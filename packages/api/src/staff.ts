import { RpcError, type RpcPort } from './port';
import { setOrderStatus } from './status';
import type { Quote, SearchResult } from './types';
import type { SlotOption } from './orders';

export type StaffErrorCode = 'bill_no_required' | 'bad_amount' | 'bill_no_taken' | 'invalid_transition' | 'not_allowed' | 'unknown';
export class StaffError extends Error {
  constructor(public code: StaffErrorCode, message: string, public other?: number) { super(message); }
}
export class PhoneOrderError extends Error {
  constructor(public code: string, message: string, public detail?: string) { super(message); }
}
export interface StaffOrderDetail {
  order: { id: number; kind: string; source: string | null; status: string; slot_day: string | null; slot_part: string | null; est_total: number | null; final_total: number | null; fee: number | null; bill_no: string | null; paid_upi: number; paid_cash: number; pay_mode: string | null; missing_rule: string | null; note: string | null; list_note: string | null; created_at: string; rider_id: string | null; rider_name: string | null; rider_phone: string | null };
  customer: { id: string; name: string | null; phone: string | null; notes: string | null };
  address: { village: string | null; landmark: string | null; lat: number | null; lng: number | null; km: number | null; alt_phone: string | null };
  items: { variant_id: string; name_ta: string; name_en: string; size: string | null; qty: number; picked_qty: number | null; line_status: string; price: number }[];
  events: { status: string; reason: string | null; at: string; by_name: string | null }[];
  photos: { path: string }[];
}
export interface FoundCustomer { id: string; name: string | null; phone: string; notes: string | null; blocked: boolean; addresses: { id: string; label: string | null; village: string | null; landmark: string | null; km: number | null; zone: string | null }[] }
export interface PhoneOrderInput { userId: string; addressId: string; lines: { variant_id: string; qty: number }[]; missingRule: 'call' | 'replace' | 'remove'; payMode: 'cash' | 'upi'; slot?: { day: string; part: 'morning' | 'evening' }; key: string }
export interface RiderOption { id: string; name: string | null; phone: string | null }

const PHONE_CODES = ['below_min', 'unavailable', 'max_qty', 'no_slot', 'bad_address', 'blocked', 'not_allowed', 'no_such_customer', 'first_order_call', 'empty_cart', 'no_zone', 'bad_qty', 'bad_missing_rule', 'bad_pay_mode'];
const CODES: StaffErrorCode[] = ['bill_no_required', 'bad_amount', 'bill_no_taken', 'invalid_transition', 'not_allowed'];

/** Staff actions on the tablet: record the bill typed in from the billing software (M9.5), assign billed orders to a rider (M9.4). */
export function staffApi(port: RpcPort) {
  return {
    async recordBill(orderId: number, billNo: string, amount: number, note: string | null): Promise<void> {
      try {
        await port.rpc('record_bill', { p_order_id: orderId, p_bill_no: billNo, p_amount: amount, p_note: note });
      } catch (e) {
        const m = e instanceof RpcError ? e.message : String(e);
        const code = CODES.find((c) => m.includes(c)) ?? 'unknown';
        const other = code === 'bill_no_taken' && e instanceof RpcError && e.detail ? Number(e.detail) : undefined;
        throw new StaffError(code, m, Number.isFinite(other) ? other : undefined);
      }
    },
    /** All or none: the server refuses the whole batch if any order is not billed. */
    assignRiders: (orderIds: number[], riderId: string) => port.rpc<number>('assign_riders', { p_order_ids: orderIds, p_rider_id: riderId }),
    orderDetail: (id: number) => port.rpc<StaffOrderDetail>('staff_order_detail', { p_order_id: id }),
    setStatus: (id: number, to: string, reason?: string) => setOrderStatus(port, id, to, reason),
    findCustomer: (phone: string) => port.rpc<FoundCustomer | null>('find_customer', { p_phone: phone }),
    search: (q: string, limit = 12, offset = 0) => port.rpc<SearchResult>('search_products', { q, p_limit: limit, p_offset: offset }),
    quote: (items: { variant_id: string; qty: number }[], zone?: string) => port.rpc<Quote>('cart_quote', { p_items: items, p_zone: zone }),
    slots: () => port.rpc<SlotOption[]>('available_slots', { p_kind: 'cart' }),
    async placePhoneOrder(i: PhoneOrderInput) {
      try {
        return await port.rpc<{ order_id: number; slot_day: string; slot_part: string; total: number; repeat: boolean }>('place_order_phone', {
          p_user_id: i.userId, p_address_id: i.addressId, p_items: i.lines, p_missing_rule: i.missingRule, p_pay_mode: i.payMode,
          p_slot_day: i.slot?.day ?? null, p_slot_part: i.slot?.part ?? null, p_key: i.key });
      } catch (e) {
        if (e instanceof RpcError) throw new PhoneOrderError(PHONE_CODES.find((c) => e.message.includes(c)) ?? 'unknown', e.message, e.detail);
        throw new PhoneOrderError('unknown', String(e));
      }
    },
    ridersList: () => port.rpc<RiderOption[]>('riders_list', {}),
  };
}
