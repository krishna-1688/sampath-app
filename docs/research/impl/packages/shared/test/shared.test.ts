import { describe, it, expect } from 'vitest';
import { rupees, offPct, nextSlot, slotLabel, setQty, itemCount, toQuoteItems, pickName } from '../src';

describe('money', () => {
  it('formats rupees with Indian grouping', () => {
    expect(rupees(1250)).toBe('₹1,250');
    expect(rupees(125000)).toBe('₹1,25,000');
    expect(rupees(12.5)).toBe('₹12.50');
    expect(rupees(0.1 + 0.2)).toBe('₹0.30');
  });
  it('computes discount percent', () => { expect(offPct(58, 62)).toBe(6); expect(offPct(60, 60)).toBe(0); });
});

describe('slots (IST)', () => {
  // 12:59 IST = 07:29 UTC
  it('before 1 PM IST gives today 4-7 PM', () => {
    const s = nextSlot(new Date('2027-01-03T07:29:00Z'));
    expect(s).toMatchObject({ date: '2027-01-03', day: 'today', start: '16:00', minutesToCutoff: 1 });
    expect(slotLabel(s)).toBe('4–7 PM');
  });
  it('at 1 PM IST rolls to tomorrow 10 AM-1 PM', () => {
    const s = nextSlot(new Date('2027-01-03T07:30:00Z'));
    expect(s).toMatchObject({ date: '2027-01-04', day: 'tomorrow', minutesToCutoff: null });
    expect(slotLabel(s)).toBe('10 AM–1 PM');
  });
  it('uses the IST date, not the UTC date, late at night', () => {
    // 23:00 UTC on 2 Jan is 04:30 IST on 3 Jan
    expect(nextSlot(new Date('2027-01-02T23:00:00Z')).date).toBe('2027-01-03');
  });
  it('photo lists cut off at 11 AM', () => {
    expect(nextSlot(new Date('2027-01-03T05:45:00Z'), 'list').day).toBe('tomorrow'); // 11:15 IST
    expect(nextSlot(new Date('2027-01-03T05:15:00Z'), 'list').day).toBe('today');    // 10:45 IST
  });
  it('rolls over month ends', () => {
    expect(nextSlot(new Date('2027-01-31T10:00:00Z')).date).toBe('2027-02-01');
  });
});

describe('cart', () => {
  const a = { variantId: 'v1', productId: 'p1' }, b = { variantId: 'v2', productId: 'p2' };
  it('adds, updates, caps and removes lines', () => {
    let c = setQty([], a, 2);
    c = setQty(c, b, 1);
    c = setQty(c, a, 50, 6);
    expect(c).toEqual([{ ...a, qty: 6 }, { ...b, qty: 1 }]);
    expect(itemCount(c)).toBe(7);
    c = setQty(c, a, 0);
    expect(toQuoteItems(c)).toEqual([{ variant_id: 'v2', qty: 1 }]);
  });
});

describe('i18n', () => {
  it('prefers Tamil names and falls back to English', () => {
    expect(pickName({ name_ta: 'பால்', name_en: 'Milk' }, 'ta')).toBe('பால்');
    expect(pickName({ name_ta: null, name_en: 'Milk' }, 'ta')).toBe('Milk');
  });
});
