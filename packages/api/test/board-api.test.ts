import { describe, expect, it } from 'vitest';
import { boardApi } from '../src/board';
import type { RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('boardApi.boardDay (M9.1)', () => {
  it('turns numeric strings into numbers and keeps flags', async () => {
    const calls: unknown[] = [];
    const r = await boardApi(port((n, a) => (calls.push([n, a]), {
      orders: [{ id: 5, status: 'placed', slot_part: 'evening', kind: 'items', source: 'app', pay_mode: 'upi', total: '410.50', bill_no: null, bill_flag: false, rider_id: null, customer_name: 'A', village: 'V', items: '5', first_order: true, created_at: 'x' }],
      slots: [{ part: 'evening', capacity: 30, booked: 24, closed: false }], lists_waiting: { count: '2', oldest_at: null } }))).boardDay('2027-01-06');
    expect(calls).toEqual([['board_day', { p_day: '2027-01-06' }]]);
    expect(r.orders[0]).toMatchObject({ total: 410.5, items: 5, first_order: true });
    expect(r.lists_waiting.count).toBe(2);
  });
});
