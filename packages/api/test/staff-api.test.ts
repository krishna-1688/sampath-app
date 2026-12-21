import { describe, expect, it } from 'vitest';
import { staffApi, StaffError } from '../src/staff';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('staffApi (M9.4, M9.5)', () => {
  it('recordBill sends the bill number, amount and note', async () => {
    const calls: unknown[] = [];
    await staffApi(port((n, a) => (calls.push([n, a]), { order_id: 5 }))).recordBill(5, 'SD-0418', 752, null);
    expect(calls).toEqual([['record_bill', { p_order_id: 5, p_bill_no: 'SD-0418', p_amount: 752, p_note: null }]]);
  });
  it('a taken bill number names the other order', async () => {
    const api = staffApi(port(() => { throw new RpcError('record_bill', 'bill_no_taken', 'P0001', '1042'); }));
    await expect(api.recordBill(5, 'X', 1, null)).rejects.toMatchObject({ code: 'bill_no_taken', other: 1042 });
  });
  it('other refusals map to codes, anything else is unknown', async () => {
    for (const c of ['bill_no_required', 'bad_amount', 'invalid_transition', 'not_allowed']) {
      await expect(staffApi(port(() => { throw new RpcError('record_bill', c); })).recordBill(5, 'X', 1, null)).rejects.toMatchObject({ code: c });
    }
    await expect(staffApi(port(() => { throw new Error('boom'); })).recordBill(5, 'X', 1, null)).rejects.toBeInstanceOf(StaffError);
  });
  it('assignRiders sends the ids and returns the count; ridersList returns riders', async () => {
    const calls: unknown[] = [];
    const api = staffApi(port((n, a) => { calls.push([n, a]); return n === 'assign_riders' ? 2 : [{ id: 'r1', name: 'Murugan', phone: '+91' }]; }));
    expect(await api.assignRiders([1, 2], 'r1')).toBe(2);
    expect(calls[0]).toEqual(['assign_riders', { p_order_ids: [1, 2], p_rider_id: 'r1' }]);
    expect(await api.ridersList()).toEqual([{ id: 'r1', name: 'Murugan', phone: '+91' }]);
  });
});

describe('staffApi order detail and phone orders (M9.2, M9.3)', () => {
  const calls: unknown[] = [];
  const api = () => staffApi(port((n, a) => { calls.push([n, a]); return n === 'find_customer' ? null : { ok: true }; }));
  it('orderDetail, setStatus, findCustomer, search, quote and slots call the right functions', async () => {
    calls.length = 0;
    const a = api();
    await a.orderDetail(5);
    await a.setStatus(5, 'cancelled', 'no answer');
    expect(await a.findCustomer('98765 43210')).toBeNull();
    await a.search('rice');
    await a.quote([{ variant_id: 'v', qty: 2 }], 'A');
    await a.slots();
    expect(calls).toEqual([
      ['staff_order_detail', { p_order_id: 5 }],
      ['set_order_status', { p_order_id: 5, p_to: 'cancelled', p_reason: 'no answer' }],
      ['find_customer', { p_phone: '98765 43210' }],
      ['search_products', { q: 'rice', p_limit: 12, p_offset: 0 }],
      ['cart_quote', { p_items: [{ variant_id: 'v', qty: 2 }], p_zone: 'A' }],
      ['available_slots', { p_kind: 'cart' }],
    ]);
  });
  it('placePhoneOrder sends the customer, address, lines, rules, slot and key', async () => {
    calls.length = 0;
    await api().placePhoneOrder({ userId: 'u', addressId: 'a', lines: [{ variant_id: 'v', qty: 1 }], missingRule: 'call', payMode: 'cash', slot: { day: '2027-01-05', part: 'evening' }, key: 'k' });
    expect(calls).toEqual([['place_order_phone', { p_user_id: 'u', p_address_id: 'a', p_items: [{ variant_id: 'v', qty: 1 }], p_missing_rule: 'call', p_pay_mode: 'cash', p_slot_day: '2027-01-05', p_slot_part: 'evening', p_key: 'k' }]]);
  });
  it('a refused phone order keeps the server code', async () => {
    const a = staffApi(port(() => { throw new RpcError('place_order_phone', 'below_min', 'P0001', '300'); }));
    await expect(a.placePhoneOrder({ userId: 'u', addressId: 'a', lines: [], missingRule: 'call', payMode: 'cash', key: 'k' })).rejects.toMatchObject({ code: 'below_min', detail: '300' });
  });
});
