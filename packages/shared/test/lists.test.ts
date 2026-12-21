import { describe, expect, it } from 'vitest';
import { LIST_FREE_DELIVERY_FROM, LIST_MIN, LIST_TWO_PLACES_OVER, listChecks, parseAmount, rotate, sortWaiting, waitingMinutes } from '../src/lists';

describe('list billing helpers (M11.4)', () => {
  it('uses the spec numbers: 500 minimum, free delivery from 1500, two places over 40 lines', () => {
    expect([LIST_MIN, LIST_FREE_DELIVERY_FROM, LIST_TWO_PLACES_OVER]).toEqual([500, 1500, 40]);
  });
  it('waiting minutes count whole minutes since sent, never negative', () => {
    expect(waitingMinutes('2027-01-04T08:19:00Z', new Date('2027-01-04T08:50:30Z'))).toBe(31);
    expect(waitingMinutes('2027-01-04T08:19:00Z', new Date('2027-01-04T08:18:00Z'))).toBe(0);
  });
  it('sorts oldest first without changing the input', () => {
    const q = [{ created_at: '2027-01-04T06:00:00Z', order_id: 2 }, { created_at: '2027-01-04T05:00:00Z', order_id: 1 }, { created_at: '2027-01-04T05:00:00Z', order_id: 0 }];
    expect(sortWaiting(q).map((x) => x.order_id)).toEqual([0, 1, 2]);
    expect(q[0]!.order_id).toBe(2);
  });
  it('rotates in 90 degree steps and wraps', () => {
    expect(rotate(0)).toBe(90);
    expect(rotate(270)).toBe(0);
    expect(rotate(180)).toBe(270);
  });
  it('parses amounts typed with commas and spaces, and rejects junk, zero, negatives and 3 decimals', () => {
    expect(parseAmount('1,283')).toBe(1283);
    expect(parseAmount(' 450.50 ')).toBe(450.5);
    for (const bad of ['', 'abc', '0', '-5', '10.123', '1.2.3']) expect(parseAmount(bad)).toBeNull();
  });
  it('checks: under the minimum, free delivery from 1500, and two slot places over 40 items', () => {
    expect(listChecks(450, 10)).toEqual({ belowMin: true, freeDelivery: false, twoPlaces: false });
    expect(listChecks(500, 40)).toEqual({ belowMin: false, freeDelivery: false, twoPlaces: false });
    expect(listChecks(1500, 41)).toEqual({ belowMin: false, freeDelivery: true, twoPlaces: true });
    expect(listChecks(1499.99, 10).freeDelivery).toBe(false);
  });
});
