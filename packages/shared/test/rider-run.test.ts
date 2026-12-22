import { describe, expect, it } from 'vitest';
import { canEndRun, crateCount, nextStop, openStops, kmText, totalKm, type RunStop } from '../src/rider-run';

const s = (id: number, status: RunStop['status'], km: number | null = 1): RunStop => ({ order_id: id, status, village: 'Melur', landmark: null, km, total: 100, pay_mode: 'cash', paid_upi: 0, paid_cash: 0, name: 'A', phone: null });

describe('rider run rules (M12.2)', () => {
  it('the next stop is the first one not yet delivered or returned, in the order given', () => {
    expect(nextStop([s(1, 'delivered'), s(2, 'out'), s(3, 'billed')])!.order_id).toBe(2);
    expect(nextStop([s(1, 'delivered'), s(2, 'returned')])).toBeNull();
    expect(nextStop([])).toBeNull();
  });
  it('open stops are billed or out', () => {
    expect(openStops([s(1, 'delivered'), s(2, 'out'), s(3, 'billed'), s(4, 'returned')]).map((x) => x.order_id)).toEqual([2, 3]);
  });
  it('End run is allowed only when a run exists and no stop is open', () => {
    expect(canEndRun([])).toBe(false);
    expect(canEndRun([s(1, 'delivered'), s(2, 'returned')])).toBe(true);
    expect(canEndRun([s(1, 'delivered'), s(2, 'out')])).toBe(false);
  });
  it('crates are loaded once the order is out (or already done)', () => {
    expect(crateCount([s(1, 'billed'), s(2, 'out'), s(3, 'delivered'), s(4, 'returned')])).toEqual({ loaded: 3, total: 4, all: false });
    expect(crateCount([s(1, 'out')])).toEqual({ loaded: 1, total: 1, all: true });
    expect(crateCount([])).toEqual({ loaded: 0, total: 0, all: false });
  });
  it('total km adds the known distances and ignores missing ones, to one decimal', () => {
    expect(totalKm([s(1, 'out', 0.6), s(2, 'out', 1.1), s(3, 'out', null)])).toBe(1.7);
  });
});

describe('kmText', () => {
  it('shows one decimal at most', () => {
    expect([0.766, 1.2, 5, 259.607, 0.04].map(kmText)).toEqual(['0.8', '1.2', '5', '259.6', '0.1']);
  });
});
