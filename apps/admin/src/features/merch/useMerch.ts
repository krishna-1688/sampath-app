import { useCallback, useEffect, useRef, useState } from 'react';
import { MerchError, type AdminKit, type AdminSection, type AskedFor, type Boost, type CatalogueApi, type KitInput, type ListedProduct, type MerchApi, type SectionInput, type Synonym } from '@sampath/api';
import type { Lang } from '@sampath/shared';
import type { FoundSize } from '../../routes/banners';

const IST_MS = 5.5 * 3600_000;
/** Today's date in India (UTC+05:30, no daylight saving), YYYY-MM-DD. */
export const istToday = (now: Date = new Date()) => new Date(now.getTime() + IST_MS).toISOString().slice(0, 10);

/** One choice per size; a size with a stock figure at or below zero, or switched off, is sold out (same rule as kit_add_lines). */
export function toFound(rows: Pick<ListedProduct, 'id' | 'name_ta' | 'name_en' | 'variants'>[], lang: Lang): FoundSize[] {
  return rows.flatMap((r) => r.variants.map((v) => ({ product_id: r.id, variant_id: v.id, label: `${lang === 'ta' ? r.name_ta : r.name_en} ${v.size_label}`,
    available: v.available && (v.stock === null || v.stock > 0) })));
}

const codeOf = (e: unknown) => (e instanceof MerchError ? e.code : 'unknown');

function useGuard() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn: () => Promise<boolean | void>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true; setBusy(true);
    try { return (await fn()) !== false; } finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, run };
}

/** Product search for the pickers; only the newest answer is kept, and fewer than 2 letters clears it. */
function useFinder(products: CatalogueApi['products'], lang: Lang) {
  const [found, setFound] = useState<FoundSize[]>([]);
  const ticket = useRef(0);
  const ref = useRef(products);
  ref.current = products;
  const search = useCallback(async (q: string) => {
    const mine = ++ticket.current;
    if (q.trim().length < 2) { setFound([]); return; }
    try {
      const r = await ref.current({ q: q.trim(), limit: 12, offset: 0 });
      if (mine === ticket.current) setFound(toFound(r.rows, lang));
    } catch { if (mine === ticket.current) setFound([]); }
  }, [lang]);
  return { found, search };
}

type BannersApi = Pick<MerchApi, 'sections' | 'kits' | 'zones' | 'saveSection' | 'deleteSection' | 'reorderSections' | 'saveKit' | 'deleteKit'>;
export function useBanners({ api, products, lang = 'ta' }: { api: BannersApi; products: CatalogueApi['products']; lang?: Lang }) {
  const [sections, setSections] = useState<AdminSection[]>([]);
  const [kits, setKits] = useState<AdminKit[]>([]);
  const [zones, setZones] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useGuard();
  const ref = useRef(api);
  ref.current = api;
  const finder = useFinder(products, lang);
  const reload = useCallback(async () => {
    try { const [s, k] = await Promise.all([ref.current.sections(), ref.current.kits()]); setSections(s); setKits(k); } catch { setError('load'); }
  }, []);
  useEffect(() => { void reload(); void ref.current.zones().then(setZones).catch(() => undefined); }, [reload]);
  const act = (fn: () => Promise<unknown>) => run(async () => { setError(null); let ok = true; try { await fn(); } catch (e) { ok = false; setError(codeOf(e)); } await reload(); return ok; });
  return {
    sections, kits, zones, error, busy, today: istToday(), found: finder.found, search: finder.search,
    saveSection: (s: SectionInput) => act(() => ref.current.saveSection(s)),
    deleteSection: (id: number) => act(() => ref.current.deleteSection(id)),
    saveKit: (k: KitInput) => act(() => ref.current.saveKit(k)),
    deleteKit: (id: number) => act(() => ref.current.deleteKit(id)),
    move: (id: number, dir: 'up' | 'down') => act(async () => {
      const ids = sections.map((x) => x.id);
      const i = ids.indexOf(id);
      const j = dir === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      await ref.current.reorderSections(ids);
    }),
  };
}

type SynApi = Pick<MerchApi, 'synonyms' | 'boosts' | 'saveSynonym' | 'deleteSynonym' | 'saveBoost' | 'deleteBoost'>;
export function useSynonyms({ api, products, lang = 'ta' }: { api: SynApi; products: CatalogueApi['products']; lang?: Lang }) {
  const [synonyms, setSynonyms] = useState<Synonym[]>([]);
  const [boosts, setBoosts] = useState<Boost[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useGuard();
  const ref = useRef(api);
  ref.current = api;
  const finder = useFinder(products, lang);
  const reload = useCallback(async () => {
    try { const [s, b] = await Promise.all([ref.current.synonyms(), ref.current.boosts()]); setSynonyms(s); setBoosts(b); } catch { setError('load'); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  const act = (fn: () => Promise<unknown>) => run(async () => { setError(null); let ok = true; try { await fn(); } catch (e) { ok = false; setError(codeOf(e)); } await reload(); return ok; });
  return {
    synonyms, boosts, error, busy, found: finder.found, search: finder.search,
    saveSynonym: (term: string, mapsTo: string) => act(() => ref.current.saveSynonym(term, mapsTo)),
    deleteSynonym: (id: number) => act(() => ref.current.deleteSynonym(id)),
    saveBoost: (q: string, productId: string, boost: number, note: string | null) => act(() => ref.current.saveBoost(q, productId, boost, note)),
    deleteBoost: (q: string, productId: string) => act(() => ref.current.deleteBoost(q, productId)),
  };
}

export function useRequests({ api }: { api: Pick<MerchApi, 'requests' | 'resolveRequests'> }) {
  const [data, setData] = useState<AskedFor>({ asked: [], searched: [] });
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useGuard();
  const ref = useRef(api);
  ref.current = api;
  const reload = useCallback(async () => { try { setData(await ref.current.requests()); } catch { setError('load'); } }, []);
  useEffect(() => { void reload(); }, [reload]);
  return {
    data, error, busy,
    resolve: (text: string, status: 'added' | 'declined') => run(async () => {
      setError(null);
      try { await ref.current.resolveRequests(text, status, null); } catch (e) { setError(codeOf(e)); }
      await reload();
    }),
  };
}
