import { describe, expect, it } from 'vitest';
import { staffApi, StaffError } from '../src/staff';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('staffApi (M9.4, M9.5)', () => {
  it('recordBill sends the bill number, amount and note', async () => {
    const calls: unknown[] = [];
    await staffApi(port((n, a) => (calls.push([n, a]), { order_id: 5 }))).recordBill(5, 'SD-0418', 752, null);
    expect(calls).toEqual([['record_bill', { p_order_id: 5, p_bill_no: 'SD-0418', p_amount: 752, p_note: null }]]);
  });
  it('a taken bill number names the other order', async () => {
    const api = staffApi(port(() => { throw new RpcError('record_bill', 'bill_no_taken', 'P0001', '1042'); }));
    await expect(api.recordBill(5, 'X', 1, null)).rejects.toMatchObject({ code: 'bill_no_taken', other: 1042 });
  });
  it('other refusals map to codes, anything else is unknown', async () => {
    for (const c of ['bill_no_required', 'bad_amount', 'invalid_transition', 'not_allowed']) {
      await expect(staffApi(port(() => { throw new RpcError('record_bill', c); })).recordBill(5, 'X', 1, null)).rejects.toMatchObject({ code: c });
    }
    await expect(staffApi(port(() => { throw new Error('boom'); })).recordBill(5, 'X', 1, null)).rejects.toBeInstanceOf(StaffError);
  });
  it('assignRiders sends the ids and returns the count; ridersList returns riders', async () => {
    const calls: unknown[] = [];
    const api = staffApi(port((n, a) => { calls.push([n, a]); return n === 'assign_riders' ? 2 : [{ id: 'r1', name: 'Murugan', phone: '+91' }]; }));
    expect(await api.assignRiders([1, 2], 'r1')).toBe(2);
    expect(calls[0]).toEqual(['assign_riders', { p_order_ids: [1, 2], p_rider_id: 'r1' }]);
    expect(await api.ridersList()).toEqual([{ id: 'r1', name: 'Murugan', phone: '+91' }]);
  });
});
