// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { CatalogueError } from '@sampath/api';
import { useProducts, useProductForm, useCategories, useSuppliers, usePrices } from './useCatalogue';

const row = (id: string) => ({ id, name_ta: id, name_en: id, brand: null, category_id: null, in_delivery: true, daily_price: false, updated_at: '', updated_by: null, photos: 2, variants: [] });

describe('useProducts', () => {
  it('loads the first page, then adds the next page, and starts over when a filter changes', async () => {
    const products = vi.fn(async (q: { offset?: number; filter?: string }) => ({ total: 3, rows: q.offset ? [row('c')] : [row('a'), row('b')] }));
    const { result } = renderHook(() => useProducts({ api: { products, categories: async () => [], suppliers: async () => [] } as never, pageSize: 2 }));
    await waitFor(() => expect(result.current.rows.map((r) => r.id)).toEqual(['a', 'b']));
    await act(async () => { await result.current.more(); });
    expect(result.current.rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    await act(async () => { result.current.setFilter('low'); });
    await waitFor(() => expect(products).toHaveBeenLastCalledWith(expect.objectContaining({ filter: 'low', offset: 0 })));
    expect(result.current.rows.map((r) => r.id)).toEqual(['a', 'b']);
  });
  it('a failed load shows load error and retry works', async () => {
    const products = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ total: 1, rows: [row('a')] });
    const { result } = renderHook(() => useProducts({ api: { products, categories: async () => [], suppliers: async () => [] } as never, pageSize: 2 }));
    await waitFor(() => expect(result.current.error).toBe('load'));
    await act(async () => { await result.current.reload(); });
    expect(result.current.error).toBeNull();
    expect(result.current.rows).toHaveLength(1);
  });
});

describe('useProductForm', () => {
  const api = (over: Record<string, unknown> = {}) => ({ product: vi.fn(async () => ({ product: { id: 'p' }, variants: [], suppliers: [], images: [] })), categories: async () => [], suppliers: async () => [], saveProduct: vi.fn(async () => 'p'), addImages: vi.fn(async () => [1, 2]), deleteImage: vi.fn(async () => 2), reorderImages: vi.fn(async () => undefined), ...over });
  it('saves, reports saved, and returns the id (for a new product)', async () => {
    const a = api();
    const { result } = renderHook(() => useProductForm({ api: a as never, id: null }));
    let id: string | null = null;
    await act(async () => { id = await result.current.save({ name_ta: 'a', name_en: 'a', variants: [], suppliers: [] } as never); });
    expect(id).toBe('p');
    expect(result.current.saved).toBe(true);
    expect(result.current.error).toBeNull();
  });
  it('keeps the server error code and does not say saved', async () => {
    const a = api({ saveProduct: vi.fn(async () => { throw new CatalogueError('photos_needed', 'x'); }) });
    const { result } = renderHook(() => useProductForm({ api: a as never, id: 'p' }));
    await waitFor(() => expect(result.current.data).not.toBeNull());
    await act(async () => { await result.current.save({} as never); });
    expect(result.current.error).toBe('photos_needed');
    expect(result.current.saved).toBe(false);
  });
  it('ignores a second save while one is running', async () => {
    let release!: () => void;
    const a = api({ saveProduct: vi.fn(() => new Promise<string>((r) => { release = () => r('p'); })) });
    const { result } = renderHook(() => useProductForm({ api: a as never, id: 'p' }));
    await waitFor(() => expect(result.current.data).not.toBeNull());
    await act(async () => { void result.current.save({} as never); void result.current.save({} as never); });
    release();
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(a.saveProduct).toHaveBeenCalledTimes(1);
  });
  it('adding a photo saves its rows and reloads the product', async () => {
    const a = api();
    const { result } = renderHook(() => useProductForm({ api: a as never, id: 'p' }));
    await waitFor(() => expect(result.current.data).not.toBeNull());
    await act(async () => { await result.current.addPhoto(null, 't', 'd'); });
    expect(a.addImages).toHaveBeenCalledWith('p', null, 't', 'd');
    expect(a.product).toHaveBeenCalledTimes(2);
  });
});

describe('useCategories / useSuppliers / usePrices', () => {
  it('moves a category by swapping the order of its siblings', async () => {
    const cats = [{ id: 1, parent_id: null, sort: 1 }, { id: 2, parent_id: null, sort: 2 }, { id: 3, parent_id: 1, sort: 1 }];
    const reorderCategories = vi.fn(async () => undefined);
    const { result } = renderHook(() => useCategories({ api: { categories: async () => cats, saveCategory: vi.fn(), deleteCategory: vi.fn(), reorderCategories } as never }));
    await waitFor(() => expect(result.current.categories).toHaveLength(3));
    await act(async () => { await result.current.move(1, 'down'); });
    expect(reorderCategories).toHaveBeenCalledWith([2, 1]);
  });
  it('a delete refusal keeps its code', async () => {
    const { result } = renderHook(() => useCategories({ api: { categories: async () => [], deleteCategory: async () => { throw new CatalogueError('category_in_use', 'x'); } } as never }));
    await act(async () => { await result.current.remove(5); });
    expect(result.current.error).toBe('category_in_use');
  });
  it('marks a supplier delayed and shows how many items changed', async () => {
    const setSupplierDelayed = vi.fn(async () => 4);
    const { result } = renderHook(() => useSuppliers({ api: { suppliers: async () => [], setSupplierDelayed, saveSupplier: vi.fn() } as never }));
    await act(async () => { await result.current.setDelayed(2, true); });
    expect(setSupplierDelayed).toHaveBeenCalledWith(2, true);
    expect(result.current.note).toBe('4');
  });
  it('saves prices, shows the count, and reloads', async () => {
    const savePrices = vi.fn(async () => 2);
    const dailyPrices = vi.fn(async () => []);
    const { result } = renderHook(() => usePrices({ api: { dailyPrices, savePrices } as never }));
    await act(async () => { await result.current.save([{ variant_id: 'a', price: 1 }, { variant_id: 'b', price: 2 }]); });
    expect(result.current.note).toBe('2');
    expect(dailyPrices).toHaveBeenCalledTimes(2);
  });
});
