import { RpcError, type RpcPort } from './port';

export type StaffErrorCode = 'bill_no_required' | 'bad_amount' | 'bill_no_taken' | 'invalid_transition' | 'not_allowed' | 'unknown';
export class StaffError extends Error {
  constructor(public code: StaffErrorCode, message: string, public other?: number) { super(message); }
}
export interface RiderOption { id: string; name: string | null; phone: string | null }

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
    ridersList: () => port.rpc<RiderOption[]>('riders_list', {}),
  };
}
