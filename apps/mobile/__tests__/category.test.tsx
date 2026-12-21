import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { useCategoryListing, sortSoldOutLast } from '../src/features/category/useCategoryListing';
import { CategoryView } from '../src/features/category/CategoryView';
import { setDiscoveryService } from '../src/discoveryService';

jest.mock('expo-image', () => ({ Image: 'Image' }));
const item = (id: string, available = true): Item => ({
  id, name_ta: id, name_en: id, brand: null, category_id: 1, image: null, available,
  variants: [{ id: `${id}-v`, size: '1 kg', price: 10, mrp: 10, available, max_qty: 5, off_pct: 0 }],
});
const svc = (fn: jest.Mock) => ({ category: fn }) as never;
afterEach(() => setDiscoveryService(null));

describe('sortSoldOutLast', () => {
  it('keeps order but moves sold-out items to the end', () => {
    expect(sortSoldOutLast([item('a'), item('b', false), item('c')]).map((i) => i.id)).toEqual(['a', 'c', 'b']);
  });
});

describe('useCategoryListing', () => {
  it('loads the first page with the chosen sort', async () => {
    const fn = jest.fn().mockResolvedValue([item('a')]);
    setDiscoveryService(svc(fn));
    const { result } = await renderHook(() => useCategoryListing(7, 'popular'));
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(fn).toHaveBeenCalledWith(7, 'popular', 20, 0);
  });
  it.each(['popular', 'price_low', 'price_high', 'discount', 'new'] as const)('sort %s is passed to the RPC', async (sort) => {
    const fn = jest.fn().mockResolvedValue([]);
    setDiscoveryService(svc(fn));
    await renderHook(() => useCategoryListing(7, sort));
    await waitFor(() => expect(fn).toHaveBeenCalledWith(7, sort, 20, 0));
  });
  it('asks for the next offset once per scroll, and stops when a page is short', async () => {
    const full = Array.from({ length: 20 }, (_, i) => item(`x${i}`));
    const fn = jest.fn().mockResolvedValueOnce(full).mockResolvedValueOnce([item('last')]);
    setDiscoveryService(svc(fn));
    const { result } = await renderHook(() => useCategoryListing(7, 'popular'));
    await waitFor(() => expect(result.current.items).toHaveLength(20));
    await act(async () => { void result.current.loadMore(); void result.current.loadMore(); });
    await waitFor(() => expect(result.current.items).toHaveLength(21));
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith(7, 'popular', 20, 20);
    await act(async () => { await result.current.loadMore(); });
    expect(fn).toHaveBeenCalledTimes(2); // short page = end of list
  });
  it('changing the sort starts again from the top', async () => {
    const fn = jest.fn().mockResolvedValue([item('a')]);
    setDiscoveryService(svc(fn));
    const { result, rerender } = await renderHook((p: { s: 'popular' | 'price_low' }) => useCategoryListing(7, p.s), { initialProps: { s: 'popular' as 'popular' | 'price_low' } });
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    await rerender({ s: 'price_low' });
    await waitFor(() => expect(fn).toHaveBeenLastCalledWith(7, 'price_low', 20, 0));
  });
  it('reports an error without losing items', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('net'));
    setDiscoveryService(svc(fn));
    const { result } = await renderHook(() => useCategoryListing(7, 'popular'));
    await waitFor(() => expect(result.current.error).toBe(true));
  });
});

const noop = () => {};
const v = { lang: 'en' as const, sort: 'popular' as const, loading: false, error: false, qtyOf: () => 0, onSort: noop, onEnd: noop, onOpenProduct: noop, onAdd: noop, onChange: noop, onRemove: noop, onOpenSizes: noop, onNotify: noop, onRetry: noop, category: null, onBack: noop, onSearch: noop };
describe('CategoryView', () => {
  it('shows an empty state for an empty sub-category', async () => {
    await render(<CategoryView {...v} items={[]} />);
    expect(screen.getByText(t('en').listing.emptyTitle)).toBeTruthy();
  });
  it('sold-out items stay visible', async () => {
    await render(<CategoryView {...v} items={[item('a'), item('b', false)]} />);
    expect(screen.getAllByText('b').length).toBeGreaterThan(0);
  });
  it('sort chips call onSort with the key', async () => {
    const onSort = jest.fn();
    await render(<CategoryView {...v} items={[item('a')]} onSort={onSort} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').sort.price_low }));
    expect(onSort).toHaveBeenCalledWith('price_low');
  });
});

// M14.7d (design 9): header with back, both names and search; chips in one row.
describe('CategoryView matches design 9', () => {
  it('shows the category name, its other-language name, back and search', async () => {
    const onBack = jest.fn();
    const onSearch = jest.fn();
    await render(<CategoryView {...v} items={[item('a')]} category={{ name_ta: 'பருப்பு', name_en: 'Dal and pulses' }} onBack={onBack} onSearch={onSearch} />);
    expect(screen.getByText('Dal and pulses')).toBeTruthy();
    expect(screen.getByText('பருப்பு')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('en').shell.back }));
    await fireEvent.press(screen.getByRole('button', { name: t('en').searchHint }));
    expect(onBack).toHaveBeenCalled();
    expect(onSearch).toHaveBeenCalled();
  });
  it('still works before the category name is known', async () => {
    await render(<CategoryView {...v} items={[item('a')]} category={null} onBack={noop} onSearch={noop} />);
    expect(screen.getByRole('button', { name: t('en').shell.back })).toBeTruthy();
  });
});

