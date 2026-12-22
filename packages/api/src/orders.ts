import { toQuoteItems, type Cart } from '@sampath/shared';
import { RpcError, type RpcPort } from './port';

export interface PlacedOrder {
  order_id: number;
  slot_day: string;
  slot_part: 'morning' | 'evening';
  total: number;
  fee: number;
  /** Set when the chosen slot filled up and the order went to the next open one. */
  moved_from: { day: string; part: 'morning' | 'evening' } | null;
  /** True when the same idempotency key had already placed this order. */
  repeat: boolean;
}

export interface SlotOption { day: string; part: 'morning' | 'evening'; left: number; full: boolean; closed: boolean; earliest: boolean }

export interface OrderRow { id: number; kind: string; status: string; slot_day: string | null; slot_part: 'morning' | 'evening' | null; total: number | null; bill_no: string | null; created_at: string; item_count: number }
export interface OrderDetail {
  order: { id: number; kind: string; status: string; slot_day: string | null; slot_part: 'morning' | 'evening' | null; total: number | null; bill_no: string | null; missing_rule: string | null; created_at: string; rider_name: string | null; rider_phone: string | null; shop_phone: string | null;
    est_total: number | null; final_total: number | null; fee: number | null; paid_upi: number | null; paid_cash: number | null; pay_mode: string | null; list_note: string | null; shop_note?: string | null; item_count?: number | null;
    billed_at: string | null; packed_by: string | null; customer_name: string | null; village: string | null; rating: { stars: number; comment: string | null } | null };
  items: { variant_id: string; name_ta: string; name_en: string; size: string; qty: number; picked_qty: number | null; line_status: 'ok' | 'missing' | 'swapped' | 'waiting_customer' | 'swap_wanted'; price: number; mrp?: number; swap_name_ta: string | null; swap_name_en: string | null }[];
  events: { status: string; reason: string | null; at: string }[];
}
export const ORDERS_PAGE = 20;

export type OrderErrorCode =
  | 'login_required' | 'blocked' | 'empty_cart' | 'bad_qty' | 'bad_address' | 'no_zone' | 'unavailable' | 'max_qty'
  | 'not_editable' | 'no_such_order' | 'below_min' | 'first_order_call' | 'too_many_lines' | 'no_slot' | 'bad_missing_rule' | 'bad_pay_mode' | 'unknown';

const CODES: OrderErrorCode[] = ['login_required', 'blocked', 'empty_cart', 'bad_qty', 'bad_address', 'no_zone', 'unavailable', 'max_qty', 'below_min', 'first_order_call', 'too_many_lines', 'no_slot', 'bad_missing_rule', 'bad_pay_mode', 'not_editable', 'no_such_order'];

/** Turns a failed place_order into a code the app maps to a Tamil/English message. */
export function orderErrorCode(e: unknown): OrderErrorCode {
  if (!(e instanceof RpcError)) return 'unknown';
  return CODES.find((c) => e.message.includes(c)) ?? 'unknown';
}

/**
 * One key per "Place order" press; resending the same key can never create a second order.
 * Phones (Hermes) have no `crypto`. The key is not a secret: it only has to differ between one customer's own orders.
 */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: Partial<Crypto> }).crypto;
  if (typeof c?.getRandomValues === 'function') c.getRandomValues(bytes);
  else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    // The time in the first 6 bytes: two presses can only meet within the same millisecond.
    let now = Date.now();
    for (let i = 5; i >= 0; i--) { bytes[i] = now % 256; now = Math.floor(now / 256); }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface PlaceOrderInput {
  addressId: string;
  cart: Cart;
  missingRule: 'call' | 'replace' | 'remove';
  payMode: 'cash' | 'upi';
  key: string;
  slot?: { day: string; part: 'morning' | 'evening' };
  /** Typed in the cart; the picker sees it. */
  note?: string;
}

/** D-037: the rider of an order that is out. `secondsAgo` is by the server's clock. */
export interface RiderPosition { rider: { lat: number; lng: number }; house: { lat: number; lng: number } | null; secondsAgo: number }

export function ordersApi(port: RpcPort) {
  return {
    /** Null unless the order is out and its rider shares a place. */
    async riderPosition(orderId: number): Promise<RiderPosition | null> {
      const r = await port.rpc<Record<string, unknown> | null>('order_rider_position', { p_order_id: orderId });
      if (!r) return null;
      return { rider: { lat: Number(r.lat), lng: Number(r.lng) }, secondsAgo: Number(r.seconds_ago ?? 0),
        house: r.house_lat == null || r.house_lng == null ? null : { lat: Number(r.house_lat), lng: Number(r.house_lng) } };
    },
    placeOrder: (i: PlaceOrderInput) =>
      port.rpc<PlacedOrder>('place_order', {
        p_address_id: i.addressId,
        p_items: toQuoteItems(i.cart),
        p_missing_rule: i.missingRule,
        p_pay_mode: i.payMode,
        p_slot_day: i.slot?.day,
        p_slot_part: i.slot?.part,
        p_key: i.key,
        p_note: i.note,
      }),
    /** My orders (kind 'items') or my lists (kind 'list'), newest first; pass the last row to get the next page. */
    myOrders: (kind: 'items' | 'list', after?: Pick<OrderRow, 'created_at' | 'id'>) =>
      port.rpc<OrderRow[]>('my_orders', { p_kind: kind, p_limit: ORDERS_PAGE, p_before: after?.created_at, p_before_id: after?.id }),
    /** Replace the lines of an order that is still 'placed'; the server reprices. */
    editOrder: (id: number, cart: Cart) => port.rpc<{ order_id: number; total: number; fee: number }>('edit_order', { p_order_id: id, p_items: toQuoteItems(cart) }),
    cancel: (id: number, reason: string) => port.rpc<string>('set_order_status', { p_order_id: id, p_to: 'cancelled', p_reason: reason }),
    rateOrder: (id: number, stars: number, tags: string[], comment: string | null) => port.rpc<null>('rate_order', { p_order_id: id, p_stars: stars, p_tags: tags, p_comment: comment }),
    /** While the picker waits on a "call me first" line: 'similar' sends it back for a swap, 'remove' drops it. already_resolved means the picker was first. */
    answerMissing: (orderId: number, variantId: string, choice: 'similar' | 'remove') => port.rpc<{ status: 'removed' | 'swap_wanted' | 'already_resolved' }>('answer_missing_item', { p_order_id: orderId, p_variant_id: variantId, p_choice: choice }),
    orderDetail: (id: number) => port.rpc<OrderDetail>('order_detail', { p_order_id: id }),
    availableSlots: (kind: 'cart' | 'list' = 'cart') => port.rpc<SlotOption[]>('available_slots', { p_kind: kind }),
  };
}
