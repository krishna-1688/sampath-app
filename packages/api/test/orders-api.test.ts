// M7.6 (API part) and M8.1 (status wrapper): typed calls, error codes the app can show in Tamil, and idempotency.
import { afterEach, describe, it, expect, vi } from 'vitest';
import { RpcError, type RpcPort } from '../src';
import { ordersApi, orderErrorCode, newIdempotencyKey } from '../src/orders';
import { setOrderStatus } from '../src/status';

const port = (fn: (name: string, args: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a) => fn(n, a) as never });
const placed = { order_id: 7, slot_day: '2027-01-04', slot_part: 'evening', total: 550, fee: 0, moved_from: null, repeat: false };

describe('orderErrorCode', () => {
  it.each([
    ['place_order: unavailable', 'unavailable'], ['place_order: below_min', 'below_min'], ['place_order: max_qty', 'max_qty'],
    ['place_order: first_order_call', 'first_order_call'], ['place_order: login_required', 'login_required'],
    ['place_order: blocked', 'blocked'], ['place_order: no_slot', 'no_slot'], ['place_order: bad_address', 'bad_address'],
    ['place_order: too_many_lines', 'too_many_lines'], // D-027
  ])('%s -> %s', (msg, code) => expect(orderErrorCode(new RpcError('place_order', msg.replace('place_order: ', '')))).toBe(code));
  it('anything else is "unknown"', () => {
    expect(orderErrorCode(new RpcError('place_order', 'connection reset'))).toBe('unknown');
    expect(orderErrorCode(new Error('boom'))).toBe('unknown');
  });
});

describe('placeOrder', () => {
  it('sends ids and quantities only, never prices, and the idempotency key', async () => {
    const calls: Record<string, unknown>[] = [];
    const api = ordersApi(port((_n, a) => (calls.push(a), placed)));
    const r = await api.placeOrder({ addressId: 'a1', cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }], missingRule: 'call', payMode: 'upi', key: 'k1' });
    expect(r.order_id).toBe(7);
    expect(calls[0]).toMatchObject({ p_address_id: 'a1', p_items: [{ variant_id: 'v1', qty: 2 }], p_missing_rule: 'call', p_pay_mode: 'upi', p_key: 'k1' });
    expect(JSON.stringify(calls[0])).not.toMatch(/price/);
  });
  it('passes a chosen later slot', async () => {
    const calls: Record<string, unknown>[] = [];
    const api = ordersApi(port((_n, a) => (calls.push(a), placed)));
    await api.placeOrder({ addressId: 'a1', cart: [{ variantId: 'v1', productId: 'p1', qty: 1 }], missingRule: 'remove', payMode: 'cash', key: 'k', slot: { day: '2027-01-06', part: 'morning' } });
    expect(calls[0]).toMatchObject({ p_slot_day: '2027-01-06', p_slot_part: 'morning' });
  });
  it('after a network failure, retrying with the same key is safe: it sends the same key again', async () => {
    const keys: unknown[] = [];
    let first = true;
    const api = ordersApi(port((_n, a) => { keys.push(a.p_key); if (first) { first = false; throw new Error('network'); } return { ...placed, repeat: true }; }));
    const input = { addressId: 'a', cart: [{ variantId: 'v', productId: 'p', qty: 1 }], missingRule: 'call' as const, payMode: 'upi' as const, key: newIdempotencyKey() };
    await expect(api.placeOrder(input)).rejects.toThrow();
    const r = await api.placeOrder(input);
    expect(keys[0]).toBe(keys[1]);
    expect(r.repeat).toBe(true);
  });
  it('slots: asks available_slots for the kind', async () => {
    const fn = vi.fn(() => []);
    await ordersApi(port(fn)).availableSlots('cart');
    expect(fn).toHaveBeenCalledWith('available_slots', { p_kind: 'cart' });
  });
});

describe('newIdempotencyKey', () => {
  it('is unique per call and long enough', () => {
    const a = newIdempotencyKey(), b = newIdempotencyKey();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(16);
  });
});

describe('setOrderStatus', () => {
  it('calls the RPC and returns the new status', async () => {
    const fn = vi.fn(() => 'cancelled');
    expect(await setOrderStatus(port(fn), 5, 'cancelled', 'changed my mind')).toBe('cancelled');
    expect(fn).toHaveBeenCalledWith('set_order_status', { p_order_id: 5, p_to: 'cancelled', p_reason: 'changed my mind' });
  });
  it('turns "invalid_transition" into a typed error', async () => {
    await expect(setOrderStatus(port(() => { throw new RpcError('set_order_status', 'invalid_transition'); }), 5, 'delivered')).rejects.toMatchObject({ code: 'invalid_transition' });
  });
});

describe('myOrders', () => {
  it('asks for 20 of a kind and pages from the last row', async () => {
    const calls: Record<string, unknown>[] = [];
    const api = ordersApi(port((_n, a) => (calls.push(a), [])));
    await api.myOrders('items');
    await api.myOrders('list', { created_at: '2027-01-01T00:00:00+00:00', id: 9 });
    expect(calls[0]).toMatchObject({ p_kind: 'items', p_limit: 20 });
    expect(calls[1]).toMatchObject({ p_kind: 'list', p_before: '2027-01-01T00:00:00+00:00', p_before_id: 9 });
  });
});

describe('editOrder and cancel (M8.4)', () => {
  it('editOrder sends ids and quantities only', async () => {
    const calls: [string, Record<string, unknown>][] = [];
    const api = ordersApi(port((n, a) => (calls.push([n, a]), { order_id: 5, total: 300, fee: 0 })));
    await api.editOrder(5, [{ variantId: 'v1', productId: 'p1', qty: 3 }]);
    expect(calls[0]).toEqual(['edit_order', { p_order_id: 5, p_items: [{ variant_id: 'v1', qty: 3 }] }]);
  });
  it('cancel goes through set_order_status with a reason', async () => {
    const calls: [string, Record<string, unknown>][] = [];
    await ordersApi(port((n, a) => (calls.push([n, a]), 'cancelled'))).cancel(5, 'changed my mind');
    expect(calls[0]).toEqual(['set_order_status', { p_order_id: 5, p_to: 'cancelled', p_reason: 'changed my mind' }]);
  });
  it('not_editable is a known error code', () => {
    expect(orderErrorCode(new RpcError('edit_order', 'not_editable'))).toBe('not_editable');
    expect(orderErrorCode(new RpcError('edit_order', 'no_such_order'))).toBe('no_such_order');
  });
});

describe('rateOrder (M8.7)', () => {
  it('sends stars, tags and comment', async () => {
    const calls: [string, Record<string, unknown>][] = [];
    await ordersApi(port((n, a) => (calls.push([n, a]), null))).rateOrder(5, 4, ['on_time'], 'Good');
    expect(calls[0]).toEqual(['rate_order', { p_order_id: 5, p_stars: 4, p_tags: ['on_time'], p_comment: 'Good' }]);
  });
});

describe('ordersApi.answerMissing (M10.3)', () => {
  it('sends the choice and returns the status', async () => {
    const calls: unknown[] = [];
    const port = { rpc: async (n: string, a: Record<string, unknown> = {}) => { calls.push([n, a]); return { status: 'removed' } as never; } };
    expect(await ordersApi(port).answerMissing(5, 'v1', 'remove')).toEqual({ status: 'removed' });
    expect(calls).toEqual([['answer_missing_item', { p_order_id: 5, p_variant_id: 'v1', p_choice: 'remove' }]]);
  });
});

// Found on the test phone, 22 Dec 2026: Hermes (Android) has no `crypto`, so every "Place order" press threw before anything was sent.
describe('newIdempotencyKey on a phone without crypto', () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each([['no crypto', undefined], ['crypto without getRandomValues', {}]])('%s: still makes long keys that differ', (_n, value) => {
    vi.stubGlobal('crypto', value);
    const keys = new Set(Array.from({ length: 2000 }, () => newIdempotencyKey()));
    expect(keys.size).toBe(2000);
    for (const k of keys) expect(k).toMatch(/^[0-9a-f]{32}$/);
  });
});
