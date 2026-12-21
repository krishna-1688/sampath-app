import { useCallback, useRef, useState } from 'react';
import type { Item } from '@sampath/api';

export interface SizeSheetApi { requestStockAlert(variantId: string): Promise<boolean> }

/** Which product's size sheet is open, and which sold-out sizes the customer asked to hear about. */
export function useSizeSheet({ api, signedIn, onNeedLogin, find }: { api: SizeSheetApi | null; signedIn: boolean; onNeedLogin: () => void; find: (productId: string) => Item | undefined }) {
  const [item, setItem] = useState<Item | null>(null);
  const [notified, setNotified] = useState<Set<string>>(new Set());
  const [error, setError] = useState(false);
  const sending = useRef(new Set<string>());

  const openSizes = useCallback((productId: string) => {
    const it = find(productId);
    if (it) { setError(false); setItem(it); }
  }, [find]);
  const close = useCallback(() => setItem(null), []);

  const notify = useCallback(async (variantId: string) => {
    if (!signedIn) return onNeedLogin();
    if (notified.has(variantId) || sending.current.has(variantId) || !api) return;
    sending.current.add(variantId);
    setError(false);
    try {
      await api.requestStockAlert(variantId);
      setNotified((s) => new Set(s).add(variantId));
    } catch { setError(true); } finally { sending.current.delete(variantId); }
  }, [api, signedIn, onNeedLogin, notified]);

  return { item, notified, error, openSizes, close, notify };
}
