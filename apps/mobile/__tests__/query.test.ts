import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Item } from '@sampath/api';
import { createCache, searchCached, useCached, rememberItems, knownItems, KNOWN_LIMIT, STALE_AFTER_MS, type KV } from '../src/lib/query';

const memory = (): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v) };
};
const item = (id: string, ta: string, en: string, brand: string | null = null): Item => ({ id, name_ta: ta, name_en: en, brand, category_id: 1, image: null, available: true, variants: [] });

describe('createCache', () => {
  it('restores what was saved after a cold start (a new cache over the same storage)', async () => {
    const kv = memory();
    await createCache(kv, () => 1000).set('home', { a: 1 });
    const hit = await createCache(kv, () => 2000).get<{ a: number }>('home');
    expect(hit?.value).toEqual({ a: 1 });
    expect(hit?.stale).toBe(false);
  });
  it('an entry older than 24 hours is still returned, marked stale', async () => {
    const kv = memory();
    await createCache(kv, () => 0).set('home', 'x');
    const hit = await createCache(kv, () => STALE_AFTER_MS + 1).get<string>('home');
    expect(hit).toEqual({ value: 'x', stale: true, savedAt: 0 });
  });
  it('a missing key, or broken saved text, gives null instead of crashing', async () => {
    const kv = memory();
    kv.data.set('sampath-cache:bad', '{nope');
    expect(await createCache(kv).get('none')).toBeNull();
    expect(await createCache(kv).get('bad')).toBeNull();
  });
  it('a storage that fails to write does not break the app', async () => {
    const cache = createCache({ getItem: async () => null, setItem: async () => { throw new Error('full'); } });
    await expect(cache.set('k', 1)).resolves.toBeUndefined();
  });
});

describe('useCached', () => {
  it('shows the saved copy first, then replaces it with fresh data and saves that', async () => {
    const kv = memory();
    await createCache(kv, () => 1).set('home', 'old');
    const fetcher = jest.fn(async () => 'new');
    const { result } = await renderHook(() => useCached({ key: 'home', fetcher, cache: createCache(kv, () => 2) }));
    await waitFor(() => expect(result.current.data).toBe('new'));
    expect(result.current.offline).toBe(false);
    expect(JSON.parse(kv.data.get('sampath-cache:home')!).value).toBe('new');
  });
  it('a stale copy is still shown and still refetched', async () => {
    const kv = memory();
    await createCache(kv, () => 0).set('home', 'old');
    const fetcher = jest.fn(async () => 'fresh');
    const { result } = await renderHook(() => useCached({ key: 'home', fetcher, cache: createCache(kv, () => STALE_AFTER_MS * 3) }));
    await waitFor(() => expect(result.current.data).toBe('fresh'));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('with no network it keeps showing the saved copy and says offline', async () => {
    const kv = memory();
    await createCache(kv, () => 1).set('home', 'old');
    const { result } = await renderHook(() => useCached({ key: 'home', fetcher: async () => { throw new Error('net'); }, cache: createCache(kv, () => 2) }));
    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(result.current.data).toBe('old');
  });
  it('with no network and nothing saved: no data, offline, not loading forever', async () => {
    const { result } = await renderHook(() => useCached({ key: 'k', fetcher: async () => { throw new Error('net'); }, cache: createCache(memory()) }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBeNull();
    expect(result.current.offline).toBe(true);
  });
  it('retry asks again and clears offline when it works', async () => {
    let up = false;
    const { result } = await renderHook(() => useCached({ key: 'k', fetcher: async () => { if (!up) throw new Error('net'); return 'ok'; }, cache: createCache(memory()) }));
    await waitFor(() => expect(result.current.offline).toBe(true));
    up = true;
    await act(async () => { await result.current.reload(); });
    expect(result.current.data).toBe('ok');
    expect(result.current.offline).toBe(false);
  });
});

describe('searchCached (offline search)', () => {
  const items = [item('1', 'நல்லெண்ணெய்', 'Gingelly Oil', 'Idhayam'), item('2', 'அரிசி', 'Ponni Rice'), item('3', 'பால்', 'Milk')];
  it('matches English names ignoring case', () => expect(searchCached(items, 'oIL').map((i) => i.id)).toEqual(['1']));
  it('matches Tamil names', () => expect(searchCached(items, 'அரிசி').map((i) => i.id)).toEqual(['2']));
  it('matches a brand and part of a word', () => expect(searchCached(items, 'idha').map((i) => i.id)).toEqual(['1']));
  it('every word must match, in any order', () => expect(searchCached(items, 'rice ponni').map((i) => i.id)).toEqual(['2']));
  it('an empty or blank search finds nothing, and so does a miss', () => {
    expect(searchCached(items, '   ')).toEqual([]);
    expect(searchCached(items, 'zzz')).toEqual([]);
  });
});

describe('remembered items (for offline search)', () => {
  it('keeps items seen on screen, newest first, without duplicates, up to a limit', async () => {
    const c = createCache(memory());
    await rememberItems([item('1', 'அ', 'A'), item('2', 'ஆ', 'B')], c);
    await rememberItems([item('3', 'இ', 'C'), item('1', 'அ', 'A2')], c);
    expect((await knownItems(c)).map((i) => i.id)).toEqual(['3', '1', '2']);
    await rememberItems(Array.from({ length: KNOWN_LIMIT + 20 }, (_, n) => item(`x${n}`, 'ஈ', 'D')), c);
    expect((await knownItems(c)).length).toBe(KNOWN_LIMIT);
  });
  it('nothing remembered gives an empty list', async () => {
    expect(await knownItems(createCache(memory()))).toEqual([]);
  });
});
