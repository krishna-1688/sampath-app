import { useCallback, useRef, useState } from 'react';
import { newIdempotencyKey, orderErrorCode, type OrderErrorCode, type PlacedOrder, type PlaceOrderInput } from '@sampath/api';
import { useCart } from '../../stores/cart';
import { telemetry } from '../../lib/telemetry';

type State = 'idle' | 'sending' | 'moved' | 'done' | 'error';

export interface PlaceOrderDeps {
  api: { placeOrder: (i: PlaceOrderInput) => Promise<PlacedOrder> };
  addressId: string | null;
  missingRule: PlaceOrderInput['missingRule'];
  payMode: PlaceOrderInput['payMode'];
  slot?: PlaceOrderInput['slot'];
  /** Typed in the cart; the picker sees it. */
  note?: string;
}

/**
 * Places the cart order once. The idempotency key stays the same until the server gives a definite answer,
 * so a retry after a lost connection can never create a second order (M7.6).
 */
export function usePlaceOrder(d: PlaceOrderDeps) {
  const [state, setState] = useState<State>('idle');
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [errorCode, setErrorCode] = useState<OrderErrorCode | null>(null);
  const busy = useRef(false);
  const key = useRef<string | null>(null);

  const place = useCallback(async (addressOverride?: string) => {
    if (busy.current) return;
    const addressId = addressOverride ?? d.addressId;
    if (!addressId) { setErrorCode('bad_address'); setState('error'); return; }
    busy.current = true;
    setState('sending');
    setErrorCode(null);
    key.current ??= newIdempotencyKey();
    try {
      const cart = useCart.getState().cart;
      const placed = await d.api.placeOrder({ addressId, cart, missingRule: d.missingRule, payMode: d.payMode, slot: d.slot, note: d.note?.trim() || undefined, key: key.current });
      useCart.getState().clear(); // the order exists now
      telemetry.track('place_order', { order_id: placed.order_id, items: cart.length, slot_part: placed.slot_part, pay_mode: d.payMode, kind: 'cart', moved: !!placed.moved_from });
      key.current = null;
      setOrder(placed);
      setState(placed.moved_from ? 'moved' : 'done');
    } catch (e) {
      const code = orderErrorCode(e);
      setErrorCode(code);
      if (code !== 'unknown') key.current = null; // a clear "no": the next try is a new order
      setState('error');
    } finally {
      busy.current = false;
    }
  }, [d.api, d.addressId, d.missingRule, d.payMode, d.slot, d.note]);

  const acceptMove = useCallback(() => setState('done'), []);
  const dismiss = useCallback(() => setState('idle'), []);
  return { place, state, order, errorCode, acceptMove, dismiss };
}
