import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Quote } from '@sampath/api';
import { useCart } from '../src/stores/cart';
import { useQuote } from '../src/features/cart/useQuote';
import { setDiscoveryService } from '../src/discoveryService';
import { setSession } from '../src/auth/session';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const line = (v: string) => ({ variantId: v, productId: `p-${v}` });
beforeEach(async () => {
  await AsyncStorage.clear();
  useCart.getState().clear();
  setDiscoveryService(null);
  setSession(null);
});

describe('cart store', () => {
  it('adds and removes', () => {
    useCart.getState().change(line('a'), 1);
    useCart.getState().change(line('a'), 1);
    expect(useCart.getState().qty('a')).toBe(2);
    useCart.getState().change(line('a'), -2);
    expect(useCart.getState().qty('a')).toBe(0);
    expect(useCart.getState().cart).toHaveLength(0);
  });
  it('caps at max_qty', () => {
    useCart.getState().change(line('a'), 10, 3);
    expect(useCart.getState().qty('a')).toBe(3);
  });
  it('keeps only ids and quantities (no prices)', () => {
    useCart.getState().change(line('a'), 1);
    expect(Object.keys(useCart.getState().cart[0]!).sort()).toEqual(['productId', 'qty', 'variantId']);
  });
  it('is saved to the phone and restored', async () => {
    useCart.getState().change(line('a'), 2);
    await waitFor(async () => expect(await AsyncStorage.getItem('cart-v1')).toContain('"qty":2'));
    const saved = (await AsyncStorage.getItem('cart-v1'))!;
    useCart.setState({ cart: [] }); // memory emptied, as after a restart
    await AsyncStorage.setItem('cart-v1', saved);
    await useCart.persist.rehydrate();
    expect(useCart.getState().qty('a')).toBe(2);
  });
  it('survives logging in (the session does not touch the cart)', () => {
    useCart.getState().change(line('a'), 1);
    setSession({ role: 'customer', blocked: false, expired: false });
    expect(useCart.getState().qty('a')).toBe(1);
  });
});

const quote = (over: Partial<Quote> = {}): Quote => ({
  zone: '', lines: [], subtotal: 0, mrp_total: 0, savings_vs_mrp: 0, promotions: [], promo_discount: 0, gifts: [], nudges: [],
  delivery_fee: 0, free_delivery_gap: 0, min_order: 0, below_min: false, total: 0, ...over,
});
const service = (q: () => Promise<Quote>) => ({ quote: jest.fn(q) }) as never;

describe('useQuote', () => {
  it('asks the server for the quote of the cart', async () => {
    useCart.getState().change(line('a'), 2);
    const svc = service(async () => quote({ subtotal: 100 }));
    setDiscoveryService(svc);
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.quote?.subtotal).toBe(100));
    expect((svc as unknown as { quote: jest.Mock }).quote).toHaveBeenCalled();
  });
  it('shows the server price, not a stale one (server wins)', async () => {
    useCart.getState().change(line('a'), 1);
    let price = 50;
    setDiscoveryService(service(async () => quote({ subtotal: price })));
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.quote?.subtotal).toBe(50));
    price = 60;
    await act(async () => { await result.current.refresh(); });
    expect(result.current.quote?.subtotal).toBe(60);
  });
  it('flags unavailable lines', async () => {
    useCart.getState().change(line('a'), 1);
    setDiscoveryService(service(async () => quote({ lines: [{ variant_id: 'a', product_id: 'p', name_ta: '', name_en: '', size: '', qty: 0, asked_qty: 1, price: 1, mrp: 1, available: false, line_total: 0, issue: 'unavailable' }] })));
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.unavailable).toEqual(['a']));
  });
  it('a quote error keeps the cart and reports the error', async () => {
    useCart.getState().change(line('a'), 1);
    setDiscoveryService(service(async () => { throw new Error('net'); }));
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(useCart.getState().qty('a')).toBe(1);
  });
  it('signed out: fee and free-delivery gap wait for a location', async () => {
    useCart.getState().change(line('a'), 1);
    setDiscoveryService(service(async () => quote({ zone: '', delivery_fee: 0, free_delivery_gap: 0 })));
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.quote).not.toBeNull());
    expect(result.current.needsLocation).toBe(true);
  });
  // OQ-28: with nobody signed in the server answers for zone A. The app must not show zone A's fee or minimum as the customer's own.
  it('signed out: zone A numbers from the server are not taken as known', async () => {
    useCart.getState().change(line('a'), 1);
    setDiscoveryService(service(async () => quote({ zone: 'A', subtotal: 200, promo_discount: 20, delivery_fee: 10, free_delivery_gap: 320, min_order: 300, below_min: true, total: 190 })));
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.quote).not.toBeNull());
    expect(result.current.needsLocation).toBe(true);
    expect(result.current.quote).toMatchObject({ zone: '', delivery_fee: 0, free_delivery_gap: 0, min_order: 0, below_min: false, total: 180 });
  });
  it('signed in: the server numbers are used as they are', async () => {
    setSession({ role: 'customer', blocked: false, expired: false });
    useCart.getState().change(line('a'), 1);
    const own = quote({ zone: 'B', subtotal: 200, delivery_fee: 25, free_delivery_gap: 600, min_order: 400, below_min: true, total: 225 });
    setDiscoveryService(service(async () => own));
    const { result } = await renderHook(() => useQuote());
    await waitFor(() => expect(result.current.quote).toEqual(own));
  });
  it('an empty cart makes no request', async () => {
    const svc = service(async () => quote());
    setDiscoveryService(svc);
    const { result } = await renderHook(() => useQuote());
    expect(result.current.quote).toBeNull();
    expect((svc as unknown as { quote: jest.Mock }).quote).not.toHaveBeenCalled();
  });
});
