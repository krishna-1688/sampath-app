import { useCart } from '../src/stores/cart';
import { makeCartHandlers } from '../src/stores/cartActions';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const find = (v: string) => (v === 'a' ? { productId: 'pa', maxQty: 3 } : undefined);
beforeEach(() => useCart.getState().clear());

describe('makeCartHandlers', () => {
  it('add puts one in the cart with the product id', () => {
    makeCartHandlers(find).onAdd('a');
    expect(useCart.getState().cart).toEqual([{ variantId: 'a', productId: 'pa', qty: 1 }]);
  });
  it('change sets the exact quantity and caps at max_qty', () => {
    const h = makeCartHandlers(find);
    h.onAdd('a');
    h.onChange('a', 2);
    expect(useCart.getState().qty('a')).toBe(2);
    h.onChange('a', 9);
    expect(useCart.getState().qty('a')).toBe(3);
  });
  it('remove empties the line', () => {
    const h = makeCartHandlers(find);
    h.onAdd('a');
    h.onRemove('a');
    expect(useCart.getState().cart).toHaveLength(0);
  });
  it('an unknown variant is ignored, not added', () => {
    makeCartHandlers(find).onAdd('zzz');
    expect(useCart.getState().cart).toHaveLength(0);
  });
});
