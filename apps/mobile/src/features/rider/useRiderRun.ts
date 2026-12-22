import { useCallback, useEffect, useRef, useState } from 'react';
import type { RiderRun } from '@sampath/shared';

export interface RunCache { get(): Promise<RiderRun | null>; set(r: RiderRun): Promise<void> }
export interface RiderRunApi { run(): Promise<RiderRun>; markLoaded(ids: number[]): Promise<{ done: number[]; failed: number[] }> }

/** Today's run. Every good answer is saved; with no network the saved run is shown and `stale` is true (M12.2 "works with weak network"). */
export function useRiderRun({ api, cache }: { api: RiderRunApi; cache: RunCache }) {
  const [run, setRun] = useState<RiderRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const ref = useRef({ api, cache });
  ref.current = { api, cache };

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const r = await ref.current.api.run();
      setRun(r); setStale(false); setError(false);
      await ref.current.cache.set(r).catch(() => undefined);
    } catch {
      const saved = await ref.current.cache.get().catch(() => null);
      if (saved) { setRun(saved); setStale(true); setError(false); } else { setError(true); }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const load = useCallback(async (ids: number[]) => {
    if (ids.length === 0) return;
    const failed = await ref.current.api.markLoaded(ids).then((r) => r.failed.length > 0, () => true);
    setLoadFailed(failed);
    await reload();
  }, [reload]);

  const loadAll = useCallback(() => load((run?.orders ?? []).filter((o) => o.status === 'billed').map((o) => o.order_id)), [load, run]);
  const loadOne = useCallback((id: number) => load([id]), [load]);

  return { run, loading, stale, error, loadFailed, reload, loadAll, loadOne };
}
