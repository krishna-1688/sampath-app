import { describe, expect, it } from 'vitest';
import { summarizeRun } from '../src/run-summary';
import type { RunStop } from '../src/rider-run';

const s = (id: number, status: RunStop['status'], extra: Partial<RunStop> = {}): RunStop => ({ order_id: id, status, village: 'Melur', landmark: null, km: 1, total: 100, pay_mode: 'cash', paid_upi: 0, paid_cash: 0, name: `C${id}`, phone: null, ...extra });

describe('summarizeRun (M12.5, design R4)', () => {
  const stops = [
    s(1, 'delivered', { paid_upi: 640 }),
    s(2, 'delivered', { paid_cash: 770 }),
    s(3, 'delivered', { paid_upi: 100, paid_cash: 52, total: 152 }),
    s(4, 'returned', { total: 318, name: 'Prakash', village: 'Pudhur' }),
  ];
  it('counts delivered and returned', () => {
    expect(summarizeRun(stops)).toMatchObject({ delivered: 3, returned: 1, open: 0 });
  });
  it('splits the money by how it was paid, counting orders that had any of each', () => {
    const r = summarizeRun(stops);
    expect(r.upi).toEqual({ count: 2, amount: 740 });
    expect(r.cash).toEqual({ count: 2, amount: 822 });
    expect(r.collected).toBe(1562);
  });
  it('cash to hand over is the cash taken, listed per customer', () => {
    const r = summarizeRun(stops);
    expect(r.cashToHandOver).toBe(822);
    expect(r.cashList.map((c) => [c.name, c.amount])).toEqual([['C2', 770], ['C3', 52]]);
  });
  it('lists the returned orders with their value', () => {
    expect(summarizeRun(stops).returnedList).toEqual([{ order_id: 4, name: 'Prakash', village: 'Pudhur', total: 318 }]);
  });
  it('adds in paise so cents never drift', () => {
    const r = summarizeRun([s(1, 'delivered', { paid_cash: 0.1 }), s(2, 'delivered', { paid_cash: 0.2 })]);
    expect(r.cashToHandOver).toBe(0.3);
  });
  it('stops still open are counted, so the screen can refuse to end the run', () => {
    expect(summarizeRun([s(1, 'out'), s(2, 'billed'), s(3, 'delivered')])).toMatchObject({ open: 2, delivered: 1 });
  });
  it('an empty run is all zeros', () => {
    expect(summarizeRun([])).toMatchObject({ delivered: 0, returned: 0, open: 0, collected: 0, cashToHandOver: 0, cashList: [], returnedList: [] });
  });
});
