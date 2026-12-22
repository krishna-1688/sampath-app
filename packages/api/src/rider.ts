import type { FailReason, RiderRun, RiderStop, RunStop, StopItem } from '@sampath/shared';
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

const nullableNum = (v: unknown): number | null => (v == null ? null : Number(v));

export function riderApi(port: RpcPort) {
  return {
    /** Everything for one door (M12.3): address, pin, contact, amount, items. */
    async stop(orderId: number): Promise<{ order: RiderStop; items: StopItem[] }> {
      const r = await port.rpc<{ order: Record<string, unknown>; items: StopItem[] }>('rider_stop', { p_order_id: orderId });
      const o = r.order;
      return {
        order: { id: num(o.id), status: String(o.status), total: num(o.total), pay_mode: (o.pay_mode as string | null) ?? null, paid_upi: num(o.paid_upi), paid_cash: num(o.paid_cash),
          name: (o.name as string | null) ?? null, phone: (o.phone as string | null) ?? null, alt_phone: (o.alt_phone as string | null) ?? null,
          village: (o.village as string | null) ?? null, landmark: (o.landmark as string | null) ?? null, lat: nullableNum(o.lat), lng: nullableNum(o.lng), km: nullableNum(o.km), tries: num(o.tries) },
        items: (r.items ?? []).map((i) => ({ ...i, qty: num(i.qty) })),
      };
    },
    /** Money taken at the door: marks the order delivered. A repeat of the same amounts changes nothing (offline replay). */
    async recordPayment(orderId: number, upi: number, cash: number, reason?: string): Promise<{ status: string; repeat: boolean }> {
      const r = await port.rpc<{ status: string; repeat: boolean }>('record_payment', { p_order_id: orderId, p_upi: upi, p_cash: cash, p_reason: reason });
      return { status: r.status, repeat: r.repeat === true };
    },
    /** Could not deliver. First time the order comes back to the shop; the second time it is cancelled and the customer is flagged. */
    async failDelivery(orderId: number, reason: FailReason): Promise<{ status: string; codBlocked: boolean }> {
      const r = await port.rpc<{ status: string; cod_blocked: boolean }>('report_failed_delivery', { p_order_id: orderId, p_reason: reason });
      return { status: r.status, codBlocked: r.cod_blocked === true };
    },
    /** D-037: where the rider is now. False: no order is out any more, so the phone should stop sharing. */
    async sharePosition(lat: number, lng: number): Promise<boolean> {
      return (await port.rpc<boolean>('rider_share_position', { p_lat: lat, p_lng: lng })) === true;
    },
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
