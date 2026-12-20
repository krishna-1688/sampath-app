import type { BoardOrder } from '@sampath/shared';
import type { RpcPort } from './port';

export interface BoardData {
  orders: BoardOrder[];
  slots: { part: 'morning' | 'evening'; capacity: number; booked: number; closed: boolean }[];
  lists_waiting: { count: number; oldest_at: string | null };
}

export function boardApi(port: RpcPort) {
  return {
    /** Everything on the Today board for one day (M9.1), numbers converted from Postgres strings. */
    async boardDay(day: string): Promise<BoardData> {
      const r = await port.rpc<{ orders: Record<string, unknown>[]; slots: BoardData['slots']; lists_waiting: { count: unknown; oldest_at: string | null } }>('board_day', { p_day: day });
      return {
        orders: r.orders.map((o) => ({ ...(o as unknown as BoardOrder), total: Number(o.total), items: Number(o.items) })),
        slots: r.slots.map((s) => ({ ...s, capacity: Number(s.capacity), booked: Number(s.booked) })),
        lists_waiting: { count: Number(r.lists_waiting.count), oldest_at: r.lists_waiting.oldest_at },
      };
    },
  };
}
