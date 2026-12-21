import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { SizeSheet } from '../src/features/product/SizeSheet';
import { useSizeSheet } from '../src/features/product/useSizeSheet';

jest.mock('expo-image', () => ({ Image: 'Image' }));
const s = t('en');
const v = (id: string, size: string, price: number, available = true) => ({ id, size, price, mrp: price, available, max_qty: 5, off_pct: 0 });
const oil: Item = { id: 'p1', name_ta: 'எண்ணெய்', name_en: 'Oil', brand: null, category_id: 1, image: null, available: true, variants: [v('a', '200 ml', 80), v('b', '500 ml', 170), v('c', '1 L', 320, false)] };
const noop = () => {};
const base = { item: oil, lang: 'en' as const, qtyOf: () => 0, notified: new Set<string>(), onAdd: noop, onChange: noop, onRemove: noop, onNotify: noop, onClose: noop };

describe('SizeSheet', () => {
  it('lists every size, sold-out ones too, with Notify me only on the sold-out one', async () => {
    await render(<SizeSheet {...base} />);
    for (const z of ['200 ml', '500 ml', '1 L']) expect(screen.getByText(z)).toBeTruthy();
    expect(screen.getAllByText(s.product.soldOut)).toHaveLength(1);
    expect(screen.getAllByLabelText(s.item.notify)).toHaveLength(1);
    expect(screen.getAllByLabelText(s.add)).toHaveLength(2);
  });
  it('adding a size reports that size; a size in the cart shows its own stepper', async () => {
    const onAdd = jest.fn();
    await render(<SizeSheet {...base} onAdd={onAdd} qtyOf={(id) => (id === 'b' ? 2 : 0)} />);
    expect(screen.getAllByLabelText(s.add)).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText(s.add));
    expect(onAdd).toHaveBeenCalledWith('a');
    expect(screen.getByLabelText(s.item.increase)).toBeTruthy();
  });
  it('the total line adds up every size in the cart', async () => {
    await render(<SizeSheet {...base} qtyOf={(id) => ({ a: 2, b: 1 } as Record<string, number>)[id] ?? 0} />);
    expect(screen.getByText(`${s.sizeSheet.total}: ₹330`)).toBeTruthy();
  });
  it('Notify me reports the size; once asked it shows the confirmation and stops being a button', async () => {
    const onNotify = jest.fn();
    await render(<SizeSheet {...base} onNotify={onNotify} />);
    await fireEvent.press(screen.getByLabelText(s.item.notify));
    expect(onNotify).toHaveBeenCalledWith('c');
    await screen.rerender(<SizeSheet {...base} onNotify={onNotify} notified={new Set(['c'])} />);
    expect(screen.getByText(s.sizeSheet.notified)).toBeTruthy();
    expect(screen.queryByLabelText(s.item.notify)).toBeNull();
  });
  it('Done closes it', async () => {
    const onClose = jest.fn();
    await render(<SizeSheet {...base} onClose={onClose} />);
    await fireEvent.press(screen.getByLabelText(s.sizeSheet.done));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('useSizeSheet', () => {
  const mk = async (over: Record<string, unknown> = {}) => {
    const api = { requestStockAlert: jest.fn(async () => true) };
    const onNeedLogin = jest.fn();
    const r = await renderHook(() => useSizeSheet({ api, signedIn: true, onNeedLogin, find: (id: string) => (id === 'p1' ? oil : undefined), ...over } as never));
    return { api, onNeedLogin, ...r };
  };
  it('opens the item by product id and closes it', async () => {
    const { result } = await mk();
    await act(async () => result.current.openSizes('p1'));
    expect(result.current.item?.id).toBe('p1');
    await act(async () => result.current.close());
    expect(result.current.item).toBeNull();
  });
  it('an unknown product does not open', async () => {
    const { result } = await mk();
    await act(async () => result.current.openSizes('zzz'));
    expect(result.current.item).toBeNull();
  });
  it('Notify me stores the request and remembers it; a second tap sends nothing more', async () => {
    const { result, api } = await mk();
    await act(async () => { await result.current.notify('c'); });
    await act(async () => { await result.current.notify('c'); });
    expect(api.requestStockAlert).toHaveBeenCalledTimes(1);
    expect(result.current.notified.has('c')).toBe(true);
  });
  it('signed out: asks to log in and sends nothing', async () => {
    const { result, api, onNeedLogin } = await mk({ signedIn: false });
    await act(async () => { await result.current.notify('c'); });
    expect(onNeedLogin).toHaveBeenCalled();
    expect(api.requestStockAlert).not.toHaveBeenCalled();
  });
  it('a failed request is not remembered and shows an error', async () => {
    const { result } = await mk({ api: { requestStockAlert: jest.fn(async () => { throw new Error('x'); }) } });
    await act(async () => { await result.current.notify('c'); });
    expect(result.current.notified.has('c')).toBe(false);
    expect(result.current.error).toBe(true);
  });
});

// M14.7f (design 13): header with the other-language name, best value tag, close button, MRP struck through.
describe('SizeSheet matches design 13', () => {
  const sugar: Item = { id: 'p2', name_ta: 'சர்க்கரை', name_en: 'Sugar', brand: null, category_id: 1, image: null, available: true,
    variants: [{ id: 'x', size: '500 g', price: 24, mrp: 26, available: true, max_qty: 5, off_pct: 8 }, { id: 'y', size: '1 kg', price: 46, mrp: 50, available: true, max_qty: 5, off_pct: 8 }] };
  it('says "Choose a size" with the other-language name', async () => {
    await render(<SizeSheet {...base} item={sugar} />);
    expect(screen.getByText(`சர்க்கரை · ${s.sizeSheet.choose}`)).toBeTruthy();
  });
  it('marks the best value size once and shows the MRP', async () => {
    await render(<SizeSheet {...base} item={sugar} />);
    expect(screen.getAllByText(s.product.bestValue)).toHaveLength(1);
    expect(screen.getByText('₹50')).toBeTruthy();
  });
  it('has a close button', async () => {
    const onClose = jest.fn();
    await render(<SizeSheet {...base} item={sugar} onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: s.sizeSheet.close }));
    expect(onClose).toHaveBeenCalled();
  });
});
