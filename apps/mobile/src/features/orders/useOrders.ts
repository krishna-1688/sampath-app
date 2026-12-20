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

  const reload = useCallback(async () => {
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
      shown.current = all.length;
      setRows(all);
      setHasMore(all.length > 0 && all.length % ORDERS_PAGE === 0);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [kind]);

  const loadMore = useCallback(async () => {
    const last = rows[rows.length - 1];
    if (!last) return;
    try {
      const more = await apiRef.current.myOrders(kind, { created_at: last.created_at, id: last.id });
      setRows((r) => r.concat(more));
      shown.current += more.length;
      setHasMore(more.length === ORDERS_PAGE);
    } catch {
      setError(true);
    }
  }, [kind, rows]);

  useEffect(() => {
    shown.current = 0;
    void reload();
  }, [reload]);
  useEffect(() => (subscribe ? subscribe(() => void reload()) : undefined), [subscribe, reload]);

  return { rows, loading, error, hasMore, loadMore, reload };
}
