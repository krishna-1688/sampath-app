import { useCallback, useEffect, useRef, useState } from 'react';
import { CatalogueError, type AdminCategory, type CatalogueApi, type DailyPriceItem, type ListedProduct, type ProductForm, type ProductInput, type Supplier } from '@sampath/api';
import type { ProductFilter } from '../../routes/products';

const codeOf = (e: unknown) => (e instanceof CatalogueError ? e.code : 'unknown');
const rowOf = (e: unknown) => (e instanceof CatalogueError && e.row ? `${e.code}@${e.row}` : codeOf(e));

/** Runs one action at a time; a second tap while one runs does nothing. */
function useGuard() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    try { return await fn(); } finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, run };
}

export function useProducts({ api, pageSize = 50 }: { api: Pick<CatalogueApi, 'products' | 'categories' | 'suppliers'>; pageSize?: number }) {
  const [rows, setRows] = useState<ListedProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilterState] = useState<ProductFilter>('all');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const apiRef = useRef(api);
  apiRef.current = api;
  const ticket = useRef(0);

  const fetchPage = useCallback(async (offset: number) => {
    const mine = ++ticket.current;
    try {
      const r = await apiRef.current.products({ filter, category: categoryId, supplier: supplierId, q: q.trim() || null, limit: pageSize, offset });
      if (mine !== ticket.current) return;
      setRows((old) => (offset === 0 ? r.rows : [...old, ...r.rows]));
      setTotal(r.total);
      setError(null);
    } catch { if (mine === ticket.current) setError('load'); }
  }, [filter, categoryId, supplierId, q, pageSize]);

  useEffect(() => { void fetchPage(0); }, [fetchPage]);
  useEffect(() => { void apiRef.current.categories().then(setCategories).catch(() => undefined); void apiRef.current.suppliers().then(setSuppliers).catch(() => undefined); }, []);

  return {
    rows, total, filter, categoryId, supplierId, q, error, categories, suppliers,
    setFilter: setFilterState, setCategoryId, setSupplierId, setQ,
    more: () => fetchPage(rows.length),
    reload: () => fetchPage(0),
  };
}

export function useProductForm({ api, id }: { api: Pick<CatalogueApi, 'product' | 'categories' | 'suppliers' | 'saveProduct' | 'addImages' | 'deleteImage' | 'reorderImages'>; id: string | null }) {
  const [data, setData] = useState<ProductForm | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  /** Goes up after each save, so the form starts again from what the server stored (new sizes then have their ids). */
  const [version, setVersion] = useState(0);
  const { busy, run } = useGuard();
  const apiRef = useRef(api);
  apiRef.current = api;

  const load = useCallback(async (pid: string) => {
    try { setData(await apiRef.current.product(pid)); } catch { setError('load'); }
  }, []);
  useEffect(() => { if (id) void load(id); }, [id, load]);
  useEffect(() => { void apiRef.current.categories().then(setCategories).catch(() => undefined); void apiRef.current.suppliers().then(setSuppliers).catch(() => undefined); }, []);

  const save = (input: ProductInput) => run(async () => {
    setError(null);
    setSaved(false);
    try {
      const pid = await apiRef.current.saveProduct(input);
      setSaved(true);
      await load(pid);
      setVersion((v) => v + 1);
      return pid;
    } catch (e) { setError(codeOf(e)); return null; }
  }).then((r) => r ?? null);

  const photoAction = (fn: () => Promise<unknown>) => run(async () => {
    setError(null);
    try { await fn(); if (id) await load(id); } catch (e) { setError(codeOf(e)); throw e; }
  });
  const distinctPhotos = data ? new Set(data.images.filter((i) => i.kind === 'thumb').map((i) => i.sort)).size : 0;

  return {
    data, categories, suppliers, error, saved, version, busy, photos: distinctPhotos, save,
    addPhoto: (variantId: string | null, thumb: string, detail: string) => photoAction(() => apiRef.current.addImages(id!, variantId, thumb, detail)),
    deletePhoto: (rowId: number) => photoAction(() => apiRef.current.deleteImage(rowId)),
    reorderPhotos: (firstIds: number[]) => photoAction(() => apiRef.current.reorderImages(id!, firstIds)),
  };
}

export function useCategories({ api }: { api: Pick<CatalogueApi, 'categories' | 'saveCategory' | 'deleteCategory' | 'reorderCategories'> }) {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useGuard();
  const apiRef = useRef(api);
  apiRef.current = api;
  const reload = useCallback(async () => { try { setCategories(await apiRef.current.categories()); } catch { setError('load'); } }, []);
  useEffect(() => { void reload(); }, [reload]);
  /** True when it was saved; false when it was refused or another save is still running. */
  const act = (fn: () => Promise<unknown>) => run(async () => { setError(null); let ok = true; try { await fn(); } catch (e) { ok = false; setError(codeOf(e)); } await reload(); return ok; }).then((ok) => ok === true);
  return {
    categories, error, busy,
    save: (c: { id?: number; name_ta: string; name_en: string; parent_id: number | null }) => act(() => apiRef.current.saveCategory(c)),
    remove: (id: number) => act(() => apiRef.current.deleteCategory(id)),
    move: (id: number, dir: 'up' | 'down') => act(async () => {
      const me = categories.find((c) => c.id === id);
      if (!me) return;
      const ids = categories.filter((c) => c.parent_id === me.parent_id).sort((a, b) => a.sort - b.sort || a.id - b.id).map((c) => c.id);
      const i = ids.indexOf(id);
      const j = dir === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      await apiRef.current.reorderCategories(ids);
    }),
  };
}

export function useSuppliers({ api }: { api: Pick<CatalogueApi, 'suppliers' | 'saveSupplier' | 'setSupplierDelayed'> }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const { busy, run } = useGuard();
  const apiRef = useRef(api);
  apiRef.current = api;
  const reload = useCallback(async () => { try { setSuppliers(await apiRef.current.suppliers()); } catch { setError('load'); } }, []);
  useEffect(() => { void reload(); }, [reload]);
  return {
    suppliers, error, note, busy,
    save: (s: Parameters<CatalogueApi['saveSupplier']>[0]) => run(async () => { setError(null); let ok = true; try { await apiRef.current.saveSupplier(s); } catch (e) { ok = false; setError(codeOf(e)); } await reload(); return ok; }).then((ok) => ok === true),
    setDelayed: (id: number, delayed: boolean) => run(async () => { setError(null); setNote(null); try { setNote(String(await apiRef.current.setSupplierDelayed(id, delayed))); } catch (e) { setError(codeOf(e)); } await reload(); }),
  };
}

export function usePrices({ api }: { api: Pick<CatalogueApi, 'dailyPrices' | 'savePrices'> }) {
  const [rows, setRows] = useState<DailyPriceItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const { busy, run } = useGuard();
  const apiRef = useRef(api);
  apiRef.current = api;
  const reload = useCallback(async () => { try { setRows(await apiRef.current.dailyPrices()); } catch { setError('load'); } }, []);
  useEffect(() => { void reload(); }, [reload]);
  return {
    rows, error, note, busy,
    save: (changes: { variant_id: string; price: number }[]) => run(async () => {
      setError(null); setNote(null);
      let ok = true;
      try { setNote(String(await apiRef.current.savePrices(changes))); } catch (e) { ok = false; setError(codeOf(e)); }
      await reload();
      return ok;
    }).then((ok) => ok === true),
  };
}

export function useImport({ api }: { api: Pick<CatalogueApi, 'importProducts' | 'categories' | 'suppliers'> }) {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const { busy, run } = useGuard();
  const apiRef = useRef(api);
  apiRef.current = api;
  useEffect(() => { void apiRef.current.categories().then(setCategories).catch(() => undefined); void apiRef.current.suppliers().then(setSuppliers).catch(() => undefined); }, []);
  return {
    categories, suppliers, error, done, busy,
    run: (products: Parameters<CatalogueApi['importProducts']>[0]) => run(async () => {
      setError(null); setDone(null);
      try { setDone(await apiRef.current.importProducts(products)); } catch (e) { setError(rowOf(e)); }
    }),
  };
}
