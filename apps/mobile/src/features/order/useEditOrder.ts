import { useCallback, useRef, useState } from 'react';
import type { Cart } from '@sampath/shared';
import { orderErrorCode, type OrderDetail, type OrderErrorCode } from '@sampath/api';

type State = 'idle' | 'saving' | 'saved' | 'cancelled' | 'error';
export interface EditLine { variantId: string; name_ta: string; name_en: string; size: string; qty: number }

export interface UseEditOrderArgs {
  api: { editOrder: (id: number, cart: Cart) => Promise<unknown>; cancel: (id: number, reason: string) => Promise<unknown> };
  orderId: number;
  items: OrderDetail['items'];
  cancelReason?: string;
}

/** Edit or cancel an order that is still 'placed'. One request at a time; the server decides if it is too late. */
export function useEditOrder({ api, orderId, items, cancelReason = 'Cancelled by customer' }: UseEditOrderArgs) {
  const [lines, setLines] = useState<EditLine[]>(() => items.map((i) => ({ variantId: i.variant_id, name_ta: i.name_ta, name_en: i.name_en, size: i.size, qty: i.qty })));
  const [state, setState] = useState<State>('idle');
  const [errorCode, setErrorCode] = useState<OrderErrorCode | null>(null);
  const [dirty, setDirty] = useState(false);
  const busy = useRef(false);

  const setQty = useCallback((variantId: string, qty: number) => { setLines((ls) => ls.map((l) => (l.variantId === variantId ? { ...l, qty } : l))); setDirty(true); }, []);
  const remove = useCallback((variantId: string) => { setLines((ls) => ls.filter((l) => l.variantId !== variantId)); setDirty(true); }, []);

  const run = useCallback(async (job: () => Promise<unknown>, done: State) => {
    if (busy.current) return;
    busy.current = true;
    setState('saving');
    setErrorCode(null);
    try { await job(); setState(done); if (done === 'saved') setDirty(false); }
    catch (e) { setErrorCode(orderErrorCode(e)); setState('error'); }
    finally { busy.current = false; }
  }, []);

  const save = useCallback(async () => {
    if (lines.length === 0) { setErrorCode('empty_cart'); setState('error'); return; }
    await run(() => api.editOrder(orderId, lines.map((l) => ({ variantId: l.variantId, productId: '', qty: l.qty }))), 'saved');
  }, [api, orderId, lines, run]);
  const cancel = useCallback(() => run(() => api.cancel(orderId, cancelReason), 'cancelled'), [api, orderId, cancelReason, run]);

  return { lines, state, errorCode, dirty, setQty, remove, save, cancel };
}
