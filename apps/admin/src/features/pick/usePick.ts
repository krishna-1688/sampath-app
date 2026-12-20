import { useCallback, useEffect, useRef, useState } from 'react';
import { PickError, type PickOrderInfo } from '@sampath/api';
import { canFinish, pickProgress, type PickLine } from '@sampath/shared';

interface Api {
  order(id: number): Promise<{ order: PickOrderInfo; lines: PickLine[] }>;
  tick(id: number, variantId: string, qty: number): Promise<void>;
  outOfStock(id: number, variantId: string, swapId: string | null): Promise<void>;
  undo(id: number, variantId: string): Promise<void>;
  start(id: number): Promise<unknown>;
  done(id: number): Promise<unknown>;
}

/** The picking screen's state. A line's calls are one at a time (a double tap sends once); every change reloads from the server, and realtime events reload too. */
export function usePick({ api, subscribe, orderId }: { api: Api; subscribe: (orderId: number, onChange: () => void) => () => void; orderId: number }) {
  const [order, setOrder] = useState<PickOrderInfo | null>(null);
  const [lines, setLines] = useState<PickLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState<string[]>([]);
  const locks = useRef(new Set<string>());
  const apiRef = useRef(api);
  apiRef.current = api;

  const reload = useCallback(async () => {
    try {
      const r = await apiRef.current.order(orderId);
      setOrder(r.order);
      setLines(r.lines);
      setError(null);
    } catch {
      setError('load');
    }
  }, [orderId]);

  useEffect(() => {
    void reload();
    return subscribe(orderId, () => void reload());
  }, [orderId, reload, subscribe]);

  const guarded = useCallback(async (key: string, fn: () => Promise<unknown>) => {
    if (locks.current.has(key)) return;
    locks.current.add(key);
    setBusy([...locks.current]);
    let refused: string | null = null;
    try {
      await fn();
    } catch (e) {
      refused = e instanceof PickError ? e.code : 'unknown';
    } finally {
      locks.current.delete(key);
      setBusy([...locks.current]);
    }
    await reload();
    if (refused) setError(refused); // the reload shows the true state; the refusal stays visible
  }, [reload]);

  const qtyOf = (v: string) => lines.find((l) => l.variant_id === v)?.qty ?? 0;
  const ok = canFinish(lines);

  return {
    order, lines, error, finished, busy, progress: pickProgress(lines), canFinish: ok, reload,
    tick: (v: string) => guarded(v, () => apiRef.current.tick(orderId, v, qtyOf(v))),
    outOfStock: (v: string, swap: string | null) => guarded(v, () => apiRef.current.outOfStock(orderId, v, swap)),
    undo: (v: string) => guarded(v, () => apiRef.current.undo(orderId, v)),
    start: () => guarded('start', () => apiRef.current.start(orderId)),
    finish: async () => {
      if (!ok) return;
      await guarded('done', async () => { await apiRef.current.done(orderId); setFinished(true); });
    },
  };
}
