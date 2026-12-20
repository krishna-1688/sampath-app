import { useCallback, useEffect, useRef, useState } from 'react';
import { StockError, type StockRow } from '@sampath/api';

interface Api {
  overview(): Promise<StockRow[]>;
  stockIn(variantId: string, qty: number): Promise<unknown>;
  count(variantId: string, counted: number): Promise<unknown>;
}

export function useStock({ api, savedLabel }: { api: Api; savedLabel: string }) {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const locks = useRef(new Set<string>());
  const apiRef = useRef(api);
  apiRef.current = api;

  const reload = useCallback(async () => {
    try { setRows(await apiRef.current.overview()); setError(null); } catch { setError('load'); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const guarded = useCallback(async (id: string, fn: () => Promise<unknown>) => {
    if (locks.current.has(id)) return;
    locks.current.add(id);
    setBusy([...locks.current]);
    let refused: string | null = null;
    try { await fn(); } catch (e) { refused = e instanceof StockError ? e.code : 'unknown'; } finally { locks.current.delete(id); setBusy([...locks.current]); }
    await reload();
    setNote(refused ? null : savedLabel);
    if (refused) setError(refused);
  }, [reload, savedLabel]);

  return {
    rows, error, note, busy, reload,
    stockIn: (id: string, qty: number) => guarded(id, () => apiRef.current.stockIn(id, qty)),
    count: (id: string, counted: number) => guarded(id, () => apiRef.current.count(id, counted)),
  };
}
