import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusError, type StaffOrderDetail } from '@sampath/api';

interface Api {
  orderDetail(id: number): Promise<StaffOrderDetail>;
  setStatus(id: number, to: string, reason?: string): Promise<unknown>;
}

export function useStaffOrder({ api, orderId, subscribe }: { api: Api; orderId: number; subscribe?: (onChange: () => void) => () => void }) {
  const [data, setData] = useState<StaffOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const apiRef = useRef(api);
  apiRef.current = api;

  const reload = useCallback(async () => {
    try { setData(await apiRef.current.orderDetail(orderId)); setError(null); } catch { setError('load'); }
  }, [orderId]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => (subscribe ? subscribe(() => void reload()) : undefined), [subscribe, reload]);

  const setStatus = useCallback(async (to: string, reason?: string) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    let refused: string | null = null;
    try { await apiRef.current.setStatus(orderId, to, reason); } catch (e) { refused = e instanceof StatusError ? e.code : 'unknown'; }
    lock.current = false;
    setBusy(false);
    await reload();
    if (refused) setError(refused);
  }, [orderId, reload]);

  return { data, error, busy, reload, setStatus };
}
