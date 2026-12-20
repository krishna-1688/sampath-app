import type { RiderRun, RunStop } from '@sampath/shared';
import type { RpcPort } from './port';
import { setOrderStatus } from './status';

const num = (v: unknown): number => Number(v ?? 0);

function stop(r: Record<string, unknown>): RunStop {
  return {
    order_id: num(r.order_id), status: r.status as RunStop['status'],
    village: (r.village as string | null) ?? null, landmark: (r.landmark as string | null) ?? null,
    km: r.km == null ? null : num(r.km), total: num(r.total), pay_mode: (r.pay_mode as string | null) ?? null,
    paid_upi: num(r.paid_upi), paid_cash: num(r.paid_cash), name: (r.name as string | null) ?? null, phone: (r.phone as string | null) ?? null,
  };
}

export function riderApi(port: RpcPort) {
  return {
    /** Today's run for the signed-in rider (M12.1), numbers converted from Postgres' numeric strings. */
    async run(): Promise<RiderRun> {
      const r = await port.rpc<{ orders: Record<string, unknown>[]; delivered: unknown; collected: unknown; to_collect: unknown }>('rider_run', {});
      return { orders: (r.orders ?? []).map(stop), delivered: num(r.delivered), collected: num(r.collected), to_collect: num(r.to_collect) };
    },
    /** Loading the van: billed → out for each order, so each customer is told. One failing order does not stop the rest. */
    async markLoaded(orderIds: number[]): Promise<{ done: number[]; failed: number[] }> {
      const done: number[] = [];
      const failed: number[] = [];
      for (const id of orderIds) {
        try { await setOrderStatus(port, id, 'out'); done.push(id); } catch { failed.push(id); }
      }
      return { done, failed };
    },
  };
}
