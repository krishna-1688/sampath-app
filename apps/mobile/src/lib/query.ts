import { useCallback, useEffect, useRef, useState } from 'react';
import type { Item } from '@sampath/api';

// M5.5: a small persisted cache so home, categories and last-viewed products open without network.
// Same behaviour as TanStack Query persistence (D-021) without adding a library to a 3 GB phone's bundle.

export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
export interface KV { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void> }
export interface Hit<T> { value: T; savedAt: number; stale: boolean }
export interface Cache { get<T>(key: string): Promise<Hit<T> | null>; set(key: string, value: unknown): Promise<void> }

const PREFIX = 'sampath-cache:';

/** A stale copy (older than 24 h) is still returned: showing last visit's catalogue beats a blank screen. */
export function createCache(kv: KV, now: () => number = Date.now): Cache {
  return {
    async get<T>(key: string) {
      try {
        const raw = await kv.getItem(PREFIX + key);
        if (!raw) return null;
        const { value, savedAt } = JSON.parse(raw) as { value: T; savedAt: number };
        return { value, savedAt, stale: now() - savedAt > STALE_AFTER_MS };
      } catch { return null; }
    },
    async set(key, value) {
      try { await kv.setItem(PREFIX + key, JSON.stringify({ value, savedAt: now() })); } catch { /* storage full: carry on without it */ }
    },
  };
}

/** The real phone storage, loaded on first use so tests need no native module. */
let shared: Cache | null = null;
export function appCache(): Cache {
  if (!shared) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-async-storage/async-storage') as KV & { default?: KV };
    shared = createCache(mod.default ?? mod);
  }
  return shared;
}

/** Saved copy first, then fresh data. If the network fails the saved copy stays and `offline` is true. */
export function useCached<T>({ key, fetcher, cache }: { key: string; fetcher: () => Promise<T>; cache?: Cache }) {
  // The answer is kept with its key: after a key change (another product, another customer) the old one is not shown.
  const [held, setHeld] = useState<{ key: string; value: T } | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const cacheRef = useRef(cache);
  cacheRef.current = cache;
  const current = useRef<string | null>(null);

  const reload = useCallback(async () => {
    const c = cacheRef.current ?? appCache();
    try {
      const fresh = await fetchRef.current();
      if (current.current !== key) return;
      setHeld({ key, value: fresh });
      setOffline(false);
      await c.set(key, fresh);
    } catch {
      if (current.current === key) setOffline(true);
    } finally {
      if (current.current === key) setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    current.current = key;
    setLoading(true);
    const c = cacheRef.current ?? appCache();
    void c.get<T>(key).then((hit) => {
      if (current.current !== key) return;
      if (hit) setHeld((d) => (d?.key === key ? d : { key, value: hit.value }));
      return reload();
    });
    return () => { current.current = null; };
  }, [key, reload]);

  const data = held?.key === key ? held.value : null;
  return { data, offline, loading, reload };
}

/** Offline search over cached items: every word must appear in the Tamil name, English name or brand. */
export function searchCached(items: Item[], query: string): Item[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return items.filter((it) => {
    const hay = `${it.name_ta} ${it.name_en} ${it.brand ?? ''}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export const KNOWN_LIMIT = 300;
/** Remember the items the customer has seen, so search can still find them with no network. */
export async function rememberItems(items: Item[], cache: Cache = appCache()): Promise<void> {
  if (items.length === 0) return;
  const old = (await cache.get<Item[]>('known-items'))?.value ?? [];
  const seen = new Set<string>();
  const merged: Item[] = [];
  for (const it of [...items, ...old]) {
    if (seen.has(it.id)) continue;
    seen.add(it.id);
    merged.push(it);
  }
  await cache.set('known-items', merged.slice(0, KNOWN_LIMIT));
}
export async function knownItems(cache: Cache = appCache()): Promise<Item[]> {
  return (await cache.get<Item[]>('known-items'))?.value ?? [];
}
