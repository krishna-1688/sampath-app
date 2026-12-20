import type { OrderDetail, Quote, QuoteLine } from '@sampath/api';
import { planRepeat, repeatOrder } from '../src/stores/repeat';
import { useCart } from '../src/stores/cart';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const it_ = (v: string, name: string, qty: number): OrderDetail['items'][number] =>
  ({ variant_id: v, name_ta: `${name}-ta`, name_en: name, size: '1 kg', qty, picked_qty: null, line_status: 'ok', price: 10, swap_name_ta: null, swap_name_en: null });
const ql = (v: string, qty: number, over: Partial<QuoteLine> = {}): QuoteLine => ({ variant_id: v, product_id: `p-${v}`, name_ta: v, name_en: v, size: '1', qty, asked_qty: qty, price: 10, mrp: 10, available: true, line_total: 10 * qty, issue: null, ...over });
const quote = (lines: QuoteLine[]) => ({ lines } as unknown as Quote);

describe('planRepeat', () => {
  it('adds available lines with their product ids', () => {
    const p = planRepeat([it_('a', 'Rice', 2)], quote([ql('a', 2)]));
    expect(p.add).toEqual([{ variantId: 'a', productId: 'p-a', qty: 2 }]);
    expect(p.skipped).toEqual([]);
  });
  it('skips sold-out lines and lines the shop no longer delivers, and lists them by name', () => {
    const p = planRepeat([it_('a', 'Rice', 2), it_('b', 'Oil', 1), it_('c', 'Salt', 1)], quote([ql('a', 2), ql('b', 1, { available: false, issue: 'unavailable' })]));
    expect(p.add.map((l) => l.variantId)).toEqual(['a']);
    expect(p.skipped.map((s) => s.name_en)).toEqual(['Oil', 'Salt']); // Salt is missing from the quote entirely
  });
  it('caps quantity at what the server allows and reports it', () => {
    const p = planRepeat([it_('a', 'Rice', 9)], quote([ql('a', 5, { asked_qty: 9, issue: 'max_qty' })]));
    expect(p.add).toEqual([{ variantId: 'a', productId: 'p-a', qty: 5 }]);
    expect(p.capped.map((c) => c.name_en)).toEqual(['Rice']);
  });
});

describe('repeatOrder', () => {
  beforeEach(() => useCart.getState().clear());
  const detail = (items: OrderDetail['items']): OrderDetail => ({ order: {} as OrderDetail['order'], items, events: [] });
  it('merges into the existing cart instead of replacing it', async () => {
    useCart.getState().change({ variantId: 'a', productId: 'p-a' }, 1);
    useCart.getState().change({ variantId: 'z', productId: 'p-z' }, 4);
    const api = { quote: jest.fn().mockResolvedValue(quote([ql('a', 2), ql('b', 1)])) };
    const r = await repeatOrder(api, detail([it_('a', 'Rice', 2), it_('b', 'Oil', 1)]));
    expect(useCart.getState().cart.map((l) => [l.variantId, l.qty]).sort()).toEqual([['a', 3], ['b', 1], ['z', 4]]);
    expect(r.added).toBe(2);
  });
  it('asks the server about the old lines only (ids and quantities)', async () => {
    const api = { quote: jest.fn().mockResolvedValue(quote([])) };
    await repeatOrder(api, detail([it_('a', 'Rice', 2)]));
    expect(api.quote).toHaveBeenCalledWith([{ variantId: 'a', productId: '', qty: 2 }]);
  });
  it('a failed quote changes nothing and throws', async () => {
    const api = { quote: jest.fn().mockRejectedValue(new Error('net')) };
    await expect(repeatOrder(api, detail([it_('a', 'Rice', 2)]))).rejects.toThrow();
    expect(useCart.getState().cart).toHaveLength(0);
  });
  it('a fully skipped order adds nothing and says so', async () => {
    const api = { quote: jest.fn().mockResolvedValue(quote([])) };
    const r = await repeatOrder(api, detail([it_('a', 'Rice', 2)]));
    expect(r.added).toBe(0);
    expect(r.skipped).toHaveLength(1);
  });
});
