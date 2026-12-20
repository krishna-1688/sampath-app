import { describe, expect, it } from 'vitest';
import { cashApi } from '../src/cash';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('cashApi (M12.5)', () => {
  it('riderCashDay turns Postgres numeric strings into numbers', async () => {
    const rows = await cashApi(port(() => [{ rider_id: 'r1', name: 'Murugan', delivered: 8, open: 0, upi: '4752.00', expected_cash: '2360.00', settled: { received: '2300.00', expected: '2360.00', difference: '-60.00', note: 'petrol' } }])).riderCashDay('2027-01-05');
    expect(rows[0]).toMatchObject({ upi: 4752, expected_cash: 2360, settled: { received: 2300, difference: -60, note: 'petrol' } });
  });
  it('settle sends the amount and note and returns the difference', async () => {
    const calls: unknown[] = [];
    const r = await cashApi(port((n, a) => (calls.push([n, a]), { expected: '2360.00', received: '2300.00', difference: '-60.00' }))).settle('r1', '2027-01-05', 2300, 'petrol');
    expect(calls).toEqual([['settle_cash', { p_rider_id: 'r1', p_day: '2027-01-05', p_received: 2300, p_note: 'petrol' }]]);
    expect(r).toEqual({ expected: 2360, received: 2300, difference: -60 });
  });
  it('maps a refusal to a code the screen understands', async () => {
    const api = cashApi(port(() => { throw new RpcError('settle_cash', 'already_settled'); }));
    await expect(api.settle('r1', '2027-01-05', 1, null)).rejects.toMatchObject({ code: 'already_settled' });
    const api2 = cashApi(port(() => { throw new RpcError('settle_cash', 'note_required'); }));
    await expect(api2.settle('r1', '2027-01-05', 1, null)).rejects.toMatchObject({ code: 'note_required' });
  });
});
