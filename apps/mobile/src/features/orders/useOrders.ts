import { useCallback, useEffect, useRef, useState } from 'react';
import { ORDERS_PAGE, type OrderRow } from '@sampath/api';

export interface UseOrdersArgs {
  api: { myOrders: (kind: 'items' | 'list', after?: Pick<OrderRow, 'created_at' | 'id'>) => Promise<OrderRow[]> };
  kind: 'items' | 'list';
  /** Realtime: call the callback whenever one of my orders changes. Returns the unsubscribe function. */
  subscribe?: (onChange: () => void) => () => void;
}

/** My orders, 20 at a time. A realtime change reloads the pages already shown, so chips stay true without a manual refresh. */
export function useOrders({ api, kind, subscribe }: UseOrdersArgs) {
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const apiRef = useRef(api);
  apiRef.current = api;
  const shown = useRef(0);
  /** Goes up with every reload: an answer that belongs to an older one is dropped. */
  const gen = useRef(0);
  const paging = useRef(false);

  const reload = useCallback(async () => {
    const mine = ++gen.current;
    paging.current = false;
    setLoading(true);
    try {
      const first = await apiRef.current.myOrders(kind);
      let all = first;
      // keep as many pages as the customer had already opened
      while (all.length < shown.current && all.length % ORDERS_PAGE === 0 && all.length > 0) {
        const tail = all[all.length - 1]!;
        const more = await apiRef.current.myOrders(kind, { created_at: tail.created_at, id: tail.id });
        if (more.length === 0) break;
        all = all.concat(more);
      }
      if (mine !== gen.current) return;
      shown.current = all.length;
      setRows(all);
      setHasMore(all.length > 0 && all.length % ORDERS_PAGE === 0);
      setError(false);
    } catch {
      if (mine === gen.current) setError(true);
    } finally {
      if (mine === gen.current) setLoading(false);
    }
  }, [kind]);

  const loadMore = useCallback(async () => {
    const last = rows[rows.length - 1];
    if (!last || paging.current) return;
    paging.current = true;
    const mine = gen.current;
    try {
      const more = await apiRef.current.myOrders(kind, { created_at: last.created_at, id: last.id });
      if (mine !== gen.current) return;
      setRows((r) => r.concat(more));
      shown.current += more.length;
      setHasMore(more.length === ORDERS_PAGE);
    } catch {
      if (mine === gen.current) setError(true);
    } finally {
      if (mine === gen.current) paging.current = false;
    }
  }, [kind, rows]);

  useEffect(() => {
    shown.current = 0;
    setRows([]);
    setHasMore(false);
    void reload();
  }, [reload]);
  useEffect(() => (subscribe ? subscribe(() => void reload()) : undefined), [subscribe, reload]);

  return { rows, loading, error, hasMore, loadMore, reload };
}
