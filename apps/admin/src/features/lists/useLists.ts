import { useCallback, useEffect, useRef, useState } from 'react';
import { ListError, type PriceListInput, type WaitingList } from '@sampath/api';

interface QueueApi { queue(): Promise<WaitingList[]> }
interface PriceApi extends QueueApi { price(i: PriceListInput): Promise<{ status: 'priced' | 'placed'; fee: number; places: number }> }

export function useListQueue({ api, subscribe }: { api: QueueApi; subscribe?: (onChange: () => void) => () => void }) {
  const [lists, setLists] = useState<WaitingList[]>([]);
  const [error, setError] = useState<string | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;
  const reload = useCallback(async () => {
    try { setLists(await apiRef.current.queue()); setError(null); } catch { setError('load'); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => (subscribe ? subscribe(() => void reload()) : undefined), [subscribe, reload]);
  return { lists, error, reload };
}

/** One list's page: finds it in the waiting queue, signs its photos, and prices it once. */
export function useListDetail({ api, orderId, sign }: { api: PriceApi; orderId: number; sign: (path: string) => Promise<string> }) {
  const [list, setList] = useState<WaitingList | null>(null);
  const [urls, setUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | undefined>(undefined);
  const [done, setDone] = useState<{ status: 'priced' | 'placed'; fee: number; places: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const apiRef = useRef(api);
  const signRef = useRef(sign);
  apiRef.current = api;
  signRef.current = sign;

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const found = (await apiRef.current.queue()).find((l) => l.order_id === orderId) ?? null;
        if (!live) return;
        setList(found);
        if (!found) { setError('gone'); return; }
        const signed = await Promise.all(found.photos.map((p) => signRef.current(p).catch(() => '')));
        if (live) setUrls(signed);
      } catch {
        if (live) setError('load');
      }
    })();
    return () => { live = false; };
  }, [orderId]);

  const send = useCallback(async (b: Omit<PriceListInput, 'orderId'>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setDone(await apiRef.current.price({ orderId, ...b }));
      setError(null);
      setErrorDetail(undefined);
    } catch (e) {
      setError(e instanceof ListError ? e.code : 'unknown');
      setErrorDetail(e instanceof ListError ? e.detail : undefined);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [orderId]);

  return { list, urls, error, errorDetail, done, busy, send };
}
