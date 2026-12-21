import { describe, expect, it } from 'vitest';
import { listsApi, ListError } from '../src/lists';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('listsApi (M11)', () => {
  it('submit sends paths, note, rules, trust, slot and key', async () => {
    const calls: unknown[] = [];
    await listsApi(port((n, a) => (calls.push([n, a]), { order_id: 3 }))).submit({ addressId: 'a', paths: ['u/d/1.jpg'], note: 'hi', missingRule: 'call', payMode: 'cash', trust: true, slot: { day: '2027-01-05', part: 'morning' }, key: 'k' });
    expect(calls).toEqual([['submit_list_order', { p_address_id: 'a', p_paths: ['u/d/1.jpg'], p_note: 'hi', p_missing_rule: 'call', p_pay_mode: 'cash', p_trust: true, p_slot_day: '2027-01-05', p_slot_part: 'morning', p_key: 'k' }]]);
  });
  it('submit without a slot or trust sends nulls and false', async () => {
    const calls: unknown[] = [];
    await listsApi(port((n, a) => (calls.push(a), {}))).submit({ addressId: 'a', paths: ['p'], note: null, missingRule: 'remove', payMode: 'upi', key: 'k' });
    expect(calls[0]).toMatchObject({ p_trust: false, p_slot_day: null, p_slot_part: null, p_note: null });
  });
  it('price sends every field and returns the server answer', async () => {
    const calls: unknown[] = [];
    const r = await listsApi(port((n, a) => (calls.push([n, a]), { status: 'priced', fee: 40, places: 1 }))).price({ orderId: 5, billNo: 'L-1', amount: 800, itemCount: 20, note: 'n', sendAnyway: false });
    expect(r).toEqual({ status: 'priced', fee: 40, places: 1 });
    expect(calls).toEqual([['price_list_order', { p_order_id: 5, p_bill_no: 'L-1', p_amount: 800, p_item_count: 20, p_note: 'n', p_send_anyway: false }]]);
  });
  it('price errors keep their code and detail (taken number names the other order, minimum gives the amount)', async () => {
    const taken = listsApi(port(() => { throw new RpcError('price_list_order', 'bill_no_taken', 'P0001', '1042'); }));
    await expect(taken.price({ orderId: 1, billNo: 'x', amount: 1, itemCount: 1, note: null })).rejects.toMatchObject({ code: 'bill_no_taken', detail: '1042' });
    const low = listsApi(port(() => { throw new RpcError('price_list_order', 'below_list_min', 'P0001', '500'); }));
    await expect(low.price({ orderId: 1, billNo: 'x', amount: 1, itemCount: 1, note: null })).rejects.toMatchObject({ code: 'below_list_min', detail: '500' });
    await expect(listsApi(port(() => { throw new Error('x'); })).price({ orderId: 1, billNo: 'x', amount: 1, itemCount: 1, note: null })).rejects.toBeInstanceOf(ListError);
  });
  it('approve, queue and saveMonthly call the right functions', async () => {
    const calls: unknown[] = [];
    const api = listsApi(port((n, a) => (calls.push([n, a]), n === 'lists_to_bill' ? [] : { status: 'placed' })));
    await api.approve(7);
    expect(await api.queue()).toEqual([]);
    await api.saveMonthly('Monthly', ['u/s/1.jpg'], 'note', 1);
    expect(calls).toEqual([
      ['approve_list_order', { p_order_id: 7 }],
      ['lists_to_bill', {}],
      ['save_monthly_list', { p_name: 'Monthly', p_paths: ['u/s/1.jpg'], p_note: 'note', p_remind_day: 1 }],
    ]);
  });
  it('approve refusals become codes', async () => {
    await expect(listsApi(port(() => { throw new RpcError('approve_list_order', 'not_priced'); })).approve(1)).rejects.toMatchObject({ code: 'not_priced' });
  });
});

describe('listsApi saved lists (M11.6)', () => {
  it('mySaved, deleteSaved and setReminder call their functions', async () => {
    const calls: unknown[] = [];
    const api = listsApi(port((n, a) => (calls.push([n, a]), n === 'my_saved_lists' ? [] : true)));
    expect(await api.mySaved()).toEqual([]);
    expect(await api.deleteSaved('s1')).toBe(true);
    expect(await api.setReminder('s1', 7)).toBe(true);
    expect(calls).toEqual([['my_saved_lists', {}], ['delete_saved_list', { p_id: 's1' }], ['set_list_reminder', { p_id: 's1', p_day: 7 }]]);
  });
});
