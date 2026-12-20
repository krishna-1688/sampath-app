import type { PickAlternative, PickLine } from '@sampath/shared';
import { RpcError, type RpcPort } from './port';
import { setOrderStatus } from './status';

export class PickError extends Error {
  constructor(public code: 'swap_required' | 'not_picking' | 'not_allowed' | 'bad_qty' | 'unknown', message: string) { super(message); }
}
export interface PickOrderInfo {
  id: number; status: string; slot_day: string | null; slot_part: string | null; missing_rule: string | null; pay_mode: string | null;
  note: string | null; customer_name: string | null; customer_phone: string | null; customer_notes: string | null; village: string | null;
}

const CODES = ['swap_required', 'not_picking', 'not_allowed', 'bad_qty'] as const;

/** The picker's calls (M10.2). Each tick is its own record_pick call so one slow line never holds up the others. */
export function pickApi(port: RpcPort) {
  const record = async (orderId: number, line: Record<string, unknown>) => {
    try {
      await port.rpc('record_pick', { p_order_id: orderId, p_lines: [line] });
    } catch (e) {
      const m = e instanceof RpcError ? e.message : String(e);
      throw new PickError(CODES.find((c) => m.includes(c)) ?? 'unknown', m);
    }
  };
  return {
    async order(orderId: number): Promise<{ order: PickOrderInfo; lines: PickLine[] }> {
      const r = await port.rpc<{ order: PickOrderInfo; lines: Record<string, unknown>[] }>('pick_order', { p_order_id: orderId });
      return {
        order: r.order,
        lines: r.lines.map((l) => ({
          ...(l as unknown as PickLine), qty: Number(l.qty), price: Number(l.price), picked_qty: l.picked_qty == null ? null : Number(l.picked_qty),
          alternatives: ((l.alternatives as PickAlternative[]) ?? []).map((a) => ({ ...a, price: Number(a.price) })),
        })),
      };
    },
    tick: (orderId: number, variantId: string, qty: number) => record(orderId, { variant_id: variantId, picked_qty: qty }),
    outOfStock: (orderId: number, variantId: string, swapId: string | null) => record(orderId, swapId ? { variant_id: variantId, out_of_stock: true, swap_id: swapId } : { variant_id: variantId, out_of_stock: true }),
    /** Undo: the server puts the taken stock back with a compensating move. */
    undo: (orderId: number, variantId: string) => record(orderId, { variant_id: variantId, undo: true }),
    start: (orderId: number) => setOrderStatus(port, orderId, 'picking'),
    done: (orderId: number) => setOrderStatus(port, orderId, 'packed'),
  };
}
