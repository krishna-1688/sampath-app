import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrderDetail } from '@sampath/api';

export interface UseOrderDetailArgs {
  api: { orderDetail: (id: number) => Promise<OrderDetail> };
  id: number;
  /** Realtime on this order and its lines; the callback runs on any change. */
  subscribe?: (onChange: () => void) => () => void;
}

export function useOrderDetail({ api, id, subscribe }: UseOrderDetailArgs) {
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [error, setError] = useState(false);
  const apiRef = useRef(api);
  apiRef.current = api;
  const reload = useCallback(async () => {
    try {
      setDetail(await apiRef.current.orderDetail(id));
      setError(false);
    } catch {
      setError(true);
    }
  }, [id]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => (subscribe ? subscribe(() => void reload()) : undefined), [subscribe, reload]);
  return { detail, error, reload };
}
