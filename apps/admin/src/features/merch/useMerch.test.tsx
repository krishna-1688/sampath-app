// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { MerchError } from '@sampath/api';
import { istToday, toFound, useBanners, useRequests, useSynonyms } from './useMerch';

const s = (id: number, sort: number) => ({ id, sort, kind: 'product_rail', title_ta: null, title_en: `S${id}`, rule: {}, zone_codes: null, starts_on: null, ends_on: null, max_items: 12, active: true, items: [] });

describe('istToday', () => {
  it('is the date in India, not UTC', () => {
    expect(istToday(new Date('2027-01-14T18:29:00Z'))).toBe('2027-01-14');   // 23:59 IST
    expect(istToday(new Date('2027-01-14T18:30:00Z'))).toBe('2027-01-15');   // 00:00 IST
  });
});

describe('toFound', () => {
  it('turns product rows into one choice per size, marking sold-out sizes', () => {
    const rows = [{ id: 'p1', name_ta: 'அ', name_en: 'Rice', variants: [{ id: 'v1', size_label: '1 kg', available: true, stock: 5 }, { id: 'v2', size_label: '5 kg', available: true, stock: 0 }] }];
    expect(toFound(rows as never, 'en')).toEqual([
      { product_id: 'p1', variant_id: 'v1', label: 'Rice 1 kg', available: true }, { product_id: 'p1', variant_id: 'v2', label: 'Rice 5 kg', available: false }]);
  });
});

describe('useBanners', () => {
  const api = (over = {}) => ({ sections: vi.fn(async () => [s(1, 1), s(2, 2), s(3, 3)]), kits: vi.fn(async () => []), zones: vi.fn(async () => ['A', 'B']),
    saveSection: vi.fn(async () => 9), deleteSection: vi.fn(async () => true), reorderSections: vi.fn(async () => undefined), saveKit: vi.fn(async () => 1), deleteKit: vi.fn(async () => true), ...over });
  it('loads sections, kits and zones', async () => {
    const { result } = renderHook(() => useBanners({ api: api() as never, products: vi.fn() as never }));
    await waitFor(() => expect(result.current.sections).toHaveLength(3));
    expect(result.current.zones).toEqual(['A', 'B']);
  });
  it('moving down swaps with the next one and saves the whole order', async () => {
    const a = api();
    const { result } = renderHook(() => useBanners({ api: a as never, products: vi.fn() as never }));
    await waitFor(() => expect(result.current.sections).toHaveLength(3));
    await act(async () => { await result.current.move(1, 'down'); });
    expect(a.reorderSections).toHaveBeenCalledWith([2, 1, 3]);
  });
  it('a refused save shows the code and reloads', async () => {
    const a = api({ saveSection: vi.fn(async () => { throw new MerchError('bad_zone', 'x'); }) });
    const { result } = renderHook(() => useBanners({ api: a as never, products: vi.fn() as never }));
    await waitFor(() => expect(result.current.sections).toHaveLength(3));
    await act(async () => { await result.current.saveSection({ kind: 'product_rail' }); });
    expect(result.current.error).toBe('bad_zone');
    expect(a.sections).toHaveBeenCalledTimes(2);
  });
  it('search asks the catalogue and keeps only the latest answer; short text clears', async () => {
    const products = vi.fn(async (q: { q: string }) => ({ total: 1, rows: [{ id: 'p', name_ta: 'x', name_en: q.q, variants: [{ id: 'v', size_label: '1', available: true, stock: null }] }] }));
    const { result } = renderHook(() => useBanners({ api: api() as never, products: products as never, lang: 'en' }));
    await act(async () => { await result.current.search('ja'); });
    expect(result.current.found[0]!.label).toBe('ja 1');
    await act(async () => { await result.current.search('j'); });
    expect(result.current.found).toEqual([]);
  });
});

describe('useSynonyms', () => {
  it('saves a word and reloads the list', async () => {
    const a = { synonyms: vi.fn(async () => []), boosts: vi.fn(async () => []), saveSynonym: vi.fn(async () => 1), deleteSynonym: vi.fn(), saveBoost: vi.fn(), deleteBoost: vi.fn() };
    const { result } = renderHook(() => useSynonyms({ api: a as never, products: vi.fn() as never }));
    await waitFor(() => expect(a.synonyms).toHaveBeenCalledTimes(1));
    await act(async () => { await result.current.saveSynonym('paal', 'milk'); });
    expect(a.saveSynonym).toHaveBeenCalledWith('paal', 'milk');
    expect(a.synonyms).toHaveBeenCalledTimes(2);
  });
});

describe('useRequests', () => {
  it('resolves and reloads; a failed load says load', async () => {
    const a = { requests: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ asked: [], searched: [] }), resolveRequests: vi.fn(async () => 2) };
    const { result } = renderHook(() => useRequests({ api: a as never }));
    await waitFor(() => expect(result.current.error).toBe('load'));
    await act(async () => { await result.current.resolve('Murukku', 'added'); });
    expect(a.resolveRequests).toHaveBeenCalledWith('Murukku', 'added', null);
    expect(result.current.error).toBeNull();
  });
});
