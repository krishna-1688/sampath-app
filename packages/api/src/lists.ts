import { RpcError, type RpcPort } from './port';

const CODES = ['no_photos', 'too_many_photos', 'bad_path', 'bad_address', 'no_zone', 'blocked', 'no_slot', 'bill_no_required', 'bill_no_taken', 'bad_amount', 'bad_item_count',
  'below_list_min', 'invalid_transition', 'slot_full', 'not_allowed', 'not_priced', 'no_such_order', 'bad_day'] as const;
export type ListErrorCode = (typeof CODES)[number] | 'unknown';
export class ListError extends Error {
  constructor(public code: ListErrorCode, message: string, public detail?: string) { super(message); }
}
const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
  try { return await fn(); } catch (e) {
    const m = e instanceof RpcError ? e.message : String(e);
    throw new ListError(CODES.find((c) => m.includes(c)) ?? 'unknown', m, e instanceof RpcError ? e.detail : undefined);
  }
};

export interface SubmitListInput {
  addressId: string; paths: string[]; note: string | null; missingRule: 'call' | 'replace' | 'remove'; payMode: 'cash' | 'upi';
  trust?: boolean; slot?: { day: string; part: 'morning' | 'evening' }; key: string;
}
export interface PriceListInput { orderId: number; billNo: string; amount: number; itemCount: number; note: string | null; sendAnyway?: boolean }
export interface SavedList { id: string; name: string; paths: string[]; note: string | null; remind_day: number | null; created_at: string }
export interface WaitingList {
  order_id: number; created_at: string; customer_name: string | null; customer_phone: string | null; customer_notes: string | null; village: string | null;
  note: string | null; missing_rule: string | null; pay_mode: string | null; slot_day: string | null; slot_part: string | null; trust_limit: number | null;
  first_order: boolean; photos: string[];
}

/** List photo orders: the customer sends, staff price, the customer approves (M11). */
export function listsApi(port: RpcPort) {
  return {
    submit: (i: SubmitListInput) => wrap(() => port.rpc<{ order_id: number; slot_day: string; slot_part: string; photos?: number; repeat: boolean }>('submit_list_order', {
      p_address_id: i.addressId, p_paths: i.paths, p_note: i.note, p_missing_rule: i.missingRule, p_pay_mode: i.payMode, p_trust: i.trust ?? false,
      p_slot_day: i.slot?.day ?? null, p_slot_part: i.slot?.part ?? null, p_key: i.key })),
    queue: () => port.rpc<WaitingList[]>('lists_to_bill', {}),
    price: (i: PriceListInput) => wrap(() => port.rpc<{ status: 'priced' | 'placed'; fee: number; places: number }>('price_list_order', {
      p_order_id: i.orderId, p_bill_no: i.billNo, p_amount: i.amount, p_item_count: i.itemCount, p_note: i.note, p_send_anyway: i.sendAnyway ?? false })),
    approve: (orderId: number) => wrap(() => port.rpc<{ status: 'placed'; repeat: boolean }>('approve_list_order', { p_order_id: orderId })),
    mySaved: () => port.rpc<SavedList[]>('my_saved_lists', {}),
    deleteSaved: (id: string) => port.rpc<boolean>('delete_saved_list', { p_id: id }),
    setReminder: (id: string, day: number | null) => port.rpc<boolean>('set_list_reminder', { p_id: id, p_day: day }),
    saveMonthly: (name: string, paths: string[], note: string | null, remindDay: number | null) =>
      wrap(() => port.rpc<string>('save_monthly_list', { p_name: name, p_paths: paths, p_note: note, p_remind_day: remindDay })),
  };
}
