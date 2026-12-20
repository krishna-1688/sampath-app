import { describe, expect, it } from 'vitest';
import { bestValueId, unitPrice } from '../src/unit-price';

describe('unitPrice', () => {
  it('1 L at 320 is 32 per 100 ml', () => expect(unitPrice('1 L', 320)).toEqual({ amount: 32, per: '100 ml' }));
  it('500 g at 60 is 12 per 100 g', () => expect(unitPrice('500 g', 60)).toEqual({ amount: 12, per: '100 g' }));
  it('1 kg at 50 is 5 per 100 g', () => expect(unitPrice('1 kg', 50)).toEqual({ amount: 5, per: '100 g' }));
  it('250 ml at 25 is 10 per 100 ml', () => expect(unitPrice('250 ml', 25)).toEqual({ amount: 10, per: '100 ml' }));
  it('6 pcs at 90 is 15 per piece', () => expect(unitPrice('6 pcs', 90)).toEqual({ amount: 15, per: 'piece' }));
  it('accepts no space and upper case', () => expect(unitPrice('500G', 60)).toEqual({ amount: 12, per: '100 g' }));
  it('unparseable size gives null, no crash', () => {
    expect(unitPrice('family pack', 99)).toBeNull();
    expect(unitPrice('', 99)).toBeNull();
    expect(unitPrice('0 g', 99)).toBeNull();
  });
});

describe('bestValueId', () => {
  const v = (id: string, size: string, price: number, available = true) => ({ id, size, price, available });
  it('picks the lowest unit price among available sizes', () => {
    expect(bestValueId([v('a', '500 g', 60), v('b', '1 kg', 100), v('c', '250 g', 40)])).toBe('b');
  });
  it('ignores sold-out sizes', () => {
    expect(bestValueId([v('a', '500 g', 60), v('b', '1 kg', 100, false)])).toBeNull(); // only one available: no comparison
    expect(bestValueId([v('a', '500 g', 60), v('b', '1 kg', 100, false), v('c', '250 g', 40)])).toBe('a');
  });
  it('a tie gives no tag', () => expect(bestValueId([v('a', '500 g', 50), v('b', '1 kg', 100)])).toBeNull());
  it('mixed units that cannot be compared give no tag', () => expect(bestValueId([v('a', '500 g', 60), v('b', '1 L', 100)])).toBeNull());
  it('unparseable sizes are skipped', () => expect(bestValueId([v('a', '500 g', 60), v('b', 'pack', 10), v('c', '1 kg', 100)])).toBe('c'));
  it('single size gives no tag', () => expect(bestValueId([v('a', '1 kg', 100)])).toBeNull());
});
