import { describe, expect, it } from 'vitest';
import { BOARD_COLUMNS, badgesFor, eveningLocked, fillPct, groupBoard, type BoardOrder } from '../src/board';

const o = (id: number, status: string, part: 'morning' | 'evening', extra: Partial<BoardOrder> = {}): BoardOrder => ({ id, status, slot_part: part, kind: 'items', source: 'app', pay_mode: 'cash', total: 100, bill_no: null, bill_flag: false, rider_id: null, customer_name: 'A', village: 'V', items: 3, first_order: false, created_at: '2027-01-06T05:00:00Z', ...extra });

describe('board grouping (M9.1)', () => {
  it('columns are NEW, PICKING, PACKED, BILLED, OUT, DELIVERED', () => {
    expect(BOARD_COLUMNS).toEqual(['placed', 'picking', 'packed', 'billed', 'out', 'delivered']);
  });
  it('puts each order in its slot lane and status column, oldest first, and counts match the cards', () => {
    const g = groupBoard([o(3, 'placed', 'evening'), o(1, 'placed', 'evening'), o(2, 'billed', 'morning'), o(4, 'delivered', 'evening')]);
    expect(g.evening.placed.map((x) => x.id)).toEqual([1, 3]);
    expect(g.morning.billed.map((x) => x.id)).toEqual([2]);
    expect(g.evening.delivered).toHaveLength(1);
    const total = (['morning', 'evening'] as const).reduce((n, p) => n + BOARD_COLUMNS.reduce((m, c) => m + g[p][c].length, 0), 0);
    expect(total).toBe(4);
  });
  it('returned and list-received orders are not cards on the board columns', () => {
    const g = groupBoard([o(1, 'returned', 'evening'), o(2, 'list_received', 'evening')]);
    expect(BOARD_COLUMNS.every((c) => g.evening[c].length === 0)).toBe(true);
  });
});

describe('badges', () => {
  it('PHONE for phone orders, LIST for list orders, 1ST ORDER, and CASH or UPI', () => {
    expect(badgesFor(o(1, 'placed', 'evening', { source: 'phone', kind: 'phone', first_order: true, pay_mode: 'cash' }))).toEqual(['PHONE', '1ST ORDER', 'CASH']);
    expect(badgesFor(o(2, 'placed', 'evening', { kind: 'list', pay_mode: 'upi' }))).toEqual(['LIST', 'UPI']);
    expect(badgesFor(o(3, 'placed', 'evening', { pay_mode: null }))).toEqual(['CASH']);
  });
});

describe('slot helpers', () => {
  it('evening is locked from 1 PM IST on the same day', () => {
    expect(eveningLocked(new Date('2027-01-06T07:29:00Z'), '2027-01-06')).toBe(false); // 12:59 IST
    expect(eveningLocked(new Date('2027-01-06T07:30:00Z'), '2027-01-06')).toBe(true); // 13:00 IST
    expect(eveningLocked(new Date('2027-01-06T07:30:00Z'), '2027-01-07')).toBe(false); // tomorrow's board
    expect(eveningLocked(new Date('2027-01-06T07:30:00Z'), '2027-01-05')).toBe(true); // a past day
  });
  it('fill is booked over capacity, capped at 100', () => {
    expect(fillPct(21, 25)).toBe(84);
    expect(fillPct(30, 25)).toBe(100);
    expect(fillPct(0, 0)).toBe(0);
  });
});
