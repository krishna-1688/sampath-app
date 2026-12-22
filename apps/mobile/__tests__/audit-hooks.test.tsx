// Code audit, 22 Dec 2026: each test reproduces one defect found by reading the hooks.
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Item, OrderRow, Quote } from '@sampath/api';
import { createOfflineQueue, isPermanentError, type QueuedAction } from '../src/lib/offline-queue';
import { useQueueFlush } from '../src/features/rider/useQueueFlush';
import { useQuote } from '../src/features/cart/useQuote';
import { useCategoryListing } from '../src/features/category/useCategoryListing';
import { useOrders } from '../src/features/orders/useOrders';
import { useMonthlyLists } from '../src/features/lists/useMonthlyLists';
import { resetShopPhoneForTests, useShopPhone } from '../src/features/shop/useShopPhone';
import { useCached, type Cache } from '../src/lib/query';
import { setAccountService } from '../src/accountService';
import { setDiscoveryService } from '../src/discoveryService';
import { bumpAddresses } from '../src/stores/addressVersion';
import { useCart } from '../src/stores/cart';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.setTimeout(30000);

const deferred = <T,>() => { let resolve!: (v: T) => void, reject!: (e: unknown) => void; const promise = new Promise<T>((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const memory = () => { const data: Record<string, string> = {}; return { getItem: async (k: string) => data[k] ?? null, setItem: async (k: string, v: string) => void (data[k] = v) }; };
const action = (key: string): Omit<QueuedAction, 'queuedAt'> => ({ key, kind: 'record_payment', args: { orderId: 1 } });
const refused = () => Object.assign(new Error('invalid_transition'), { code: 'P0001' });

describe('offline queue: a payment is never lost', () => {
  it('an action added while another is being sent is kept and sent', async () => {
    const gate = deferred<void>();
    const sent: string[] = [];
    const q = createOfflineQueue({ storage: memory(), run: async (a) => { if (a.key === 'pay-1') await gate.promise; sent.push(a.key); return a.key; } });
    const first = q.submit(action('pay-1'));
    await new Promise((r) => setTimeout(r, 5));
    const second = q.submit(action('pay-2'));
    await new Promise((r) => setTimeout(r, 5));
    gate.resolve();
    expect(await first).toEqual({ state: 'sent', value: 'pay-1' });
    expect(await second).toEqual({ state: 'sent', value: 'pay-2' });
    expect(sent).toEqual(['pay-1', 'pay-2']);
    expect(await q.list()).toEqual([]);
  });
  it('two actions added at the same moment are both saved', async () => {
    const q = createOfflineQueue({ storage: memory(), run: jest.fn() });
    await Promise.all([q.enqueue(action('a')), q.enqueue(action('b'))]);
    expect((await q.list()).map((x) => x.key)).toEqual(['a', 'b']);
  });
  it('an action whose send is stopped by the network says queued to both callers', async () => {
    const q = createOfflineQueue({ storage: memory(), run: async () => { throw new Error('Network request failed'); } });
    expect(await Promise.all([q.submit(action('a')), q.submit(action('b'))])).toEqual([{ state: 'queued' }, { state: 'queued' }]);
    expect(await q.list()).toHaveLength(2);
  });
  it('a login that ran out is not a refusal: the payment waits for the next login', () => {
    expect(isPermanentError(Object.assign(new Error('permission denied for function record_payment'), { code: '42501' }))).toBe(false);
    expect(isPermanentError(Object.assign(new Error('login_required'), { code: '42501' }))).toBe(false);
    expect(isPermanentError(Object.assign(new Error('not_your_order'), { code: '42501' }))).toBe(true);
  });
  it('a refusal nobody was waiting for is remembered until the rider has seen it; one already shown is not', async () => {
    const storage = memory();
    let online = false;
    const run = async () => { if (!online) throw new Error('Network request failed'); throw refused(); };
    const q = createOfflineQueue({ storage, run });
    await q.submit(action('pay-1'));
    online = true;
    expect((await q.submit(action('pay-2'))).state).toBe('rejected');
    const again = createOfflineQueue({ storage, run });
    expect((await again.refused()).map((x) => x.key)).toEqual(['pay-1']);
    await again.clearRefused();
    expect(await again.refused()).toEqual([]);
  });
});

describe('useQueueFlush', () => {
  it('reports refused actions and reloads the run', async () => {
    const onSent = jest.fn();
    const q = createOfflineQueue({ storage: memory(), run: async () => { throw refused(); } });
    await q.enqueue(action('pay-7'));
    const { result } = await renderHook(() => useQueueFlush(q, { onSent }));
    await waitFor(() => expect(result.current.refused.map((x) => x.key)).toEqual(['pay-7']));
    expect(onSent).toHaveBeenCalledTimes(1);
    await act(async () => { await result.current.dismissRefused(); });
    expect(result.current.refused).toEqual([]);
  });
});

describe('useQuote', () => {
  const quote = (total: number) => ({ total, subtotal: total, promo_discount: 0, zone: 'A', lines: [] }) as unknown as Quote;
  beforeEach(() => useCart.getState().clear());
  afterEach(() => { setDiscoveryService(null); useCart.getState().clear(); });
  it('a slow older answer does not replace a newer one, or come back after the cart is emptied', async () => {
    const a = deferred<Quote>(), b = deferred<Quote>(), c = deferred<Quote>();
    const fn = jest.fn().mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise).mockReturnValueOnce(c.promise);
    setDiscoveryService({ quote: fn } as never);
    useCart.getState().change({ variantId: 'v', productId: 'p' }, 1);
    const { result } = await renderHook(() => useQuote());
    await act(async () => { useCart.getState().change({ variantId: 'v', productId: 'p' }, 1); });
    await act(async () => { b.resolve(quote(20)); });
    await act(async () => { a.resolve(quote(10)); });
    expect(result.current.quote?.total).toBe(20);
    await act(async () => { useCart.getState().change({ variantId: 'v', productId: 'p' }, 1); });
    await act(async () => { useCart.getState().clear(); });
    await act(async () => { c.resolve(quote(30)); });
    expect(result.current.quote).toBeNull();
  });
  it('asks again when the saved addresses change, because the fee depends on the zone', async () => {
    const fn = jest.fn().mockResolvedValue(quote(10));
    setDiscoveryService({ quote: fn } as never);
    useCart.getState().change({ variantId: 'v', productId: 'p' }, 1);
    await renderHook(() => useQuote());
    await act(async () => { bumpAddresses(); });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('useCategoryListing', () => {
  afterEach(() => setDiscoveryService(null));
  it('an old answer after a sort change does not let one page load twice', async () => {
    const item = (id: string) => ({ id, available: true, variants: [] }) as unknown as Item;
    const old = deferred<Item[]>(), fresh = deferred<Item[]>();
    const fn = jest.fn().mockReturnValueOnce(old.promise).mockReturnValue(fresh.promise);
    setDiscoveryService({ category: fn } as never);
    const { result, rerender } = await renderHook(({ s }: { s: 'popular' | 'new' }) => useCategoryListing(1, s), { initialProps: { s: 'popular' } });
    await rerender({ s: 'new' });
    await act(async () => { old.resolve([item('old')]); });
    await act(async () => { void result.current.loadMore(); });
    await act(async () => { fresh.resolve([item('x')]); });
    expect(result.current.items.map((i) => i.id)).toEqual(['x']);
  });
});

describe('useOrders', () => {
  const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: from - i, created_at: `t${from - i}` }) as unknown as OrderRow);
  it('pressing Load more twice adds the page once', async () => {
    const myOrders = jest.fn().mockResolvedValueOnce(rows(100, 20)).mockResolvedValue(rows(80, 5));
    const { result } = await renderHook(() => useOrders({ api: { myOrders }, kind: 'items' }));
    await waitFor(() => expect(result.current.rows).toHaveLength(20));
    await act(async () => { await Promise.all([result.current.loadMore(), result.current.loadMore()]); });
    expect(result.current.rows).toHaveLength(25);
  });
  it('a slow answer for the old tab does not show under the new one', async () => {
    const slow = deferred<OrderRow[]>();
    const myOrders = jest.fn((k: string) => (k === 'items' ? slow.promise : Promise.resolve(rows(5, 1))));
    const { result, rerender } = await renderHook(({ k }: { k: 'items' | 'list' }) => useOrders({ api: { myOrders }, kind: k }), { initialProps: { k: 'items' } });
    await rerender({ k: 'list' });
    await waitFor(() => expect(result.current.rows.map((r) => r.id)).toEqual([5]));
    await act(async () => { slow.resolve(rows(99, 3)); });
    expect(result.current.rows.map((r) => r.id)).toEqual([5]);
  });
});

describe('useMonthlyLists.sendAgain', () => {
  it('a retry does not copy a photo onto the copy it already made', async () => {
    const made = new Set<string>();
    const copy = jest.fn(async (_: string, to: string) => { if (made.has(to)) throw new Error('The resource already exists'); made.add(to); });
    const submit = jest.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValue({ order_id: 9 });
    const api = { mySaved: jest.fn().mockResolvedValue([{ id: 's', name: 'S', paths: ['u/saved/a/1.jpg', 'u/saved/a/2.jpg'], note: null, remind_day: 1 }]), submit };
    const { result } = await renderHook(() => useMonthlyLists({ uid: 'u', api, copy, newDraft: () => 'd', key: () => 'k' } as never));
    await waitFor(() => expect(result.current.lists).toHaveLength(1));
    const go = () => act(async () => { await result.current.sendAgain('s', { addressId: 'a', missingRule: 'call', payMode: 'cash' }); });
    await go();
    await go();
    expect(result.current.sentOrderId).toBe(9);
    expect(submit).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'k', paths: ['u/d/1.jpg', 'u/d/2.jpg'] }));
  });
});

describe('useShopPhone', () => {
  it('tries again on the next screen after a failed read', async () => {
    resetShopPhoneForTests();
    const shop = jest.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValue({ phone: '+911' });
    setAccountService({ shop } as never);
    const a = await renderHook(() => useShopPhone());
    await act(async () => {});
    expect(a.result.current).toBeNull();
    const b = await renderHook(() => useShopPhone());
    await waitFor(() => expect(b.result.current).toBe('+911'));
    setAccountService(null);
    resetShopPhoneForTests();
  });
});

describe('useCached', () => {
  it('a new key never shows or saves the answer of the old key', async () => {
    const store: Record<string, unknown> = {};
    const cache: Cache = { get: async () => null, set: async (k, v) => void (store[k] = v) };
    const one = deferred<string>(), two = deferred<string>();
    const { result, rerender } = await renderHook(({ k }: { k: string }) => useCached({ key: k, cache, fetcher: () => (k === 'one' ? one.promise : k === 'two' ? two.promise : new Promise<string>(() => undefined)) }), { initialProps: { k: 'one' } });
    await rerender({ k: 'two' });
    await act(async () => { one.resolve('first customer'); });
    expect(result.current.data).toBeNull();
    await act(async () => { two.resolve('second customer'); });
    expect(result.current.data).toBe('second customer');
    expect(store.two).toBe('second customer');
    await rerender({ k: 'three' });
    expect(result.current.data).toBeNull();
  });
});
