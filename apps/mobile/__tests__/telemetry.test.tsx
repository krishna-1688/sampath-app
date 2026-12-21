import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Sentry from '@sentry/react-native';
import { initTelemetry, telemetry, resetTelemetryForTests, type TelemetryConfig } from '../src/lib/telemetry';
import { useCart } from '../src/stores/cart';
import { usePlaceOrder } from '../src/features/checkout/usePlaceOrder';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn(), wrap: (c: unknown) => c }));

const cfg = (over: Partial<TelemetryConfig> = {}): TelemetryConfig => ({ sentryDsn: 'https://k@o1.ingest.sentry.io/1', posthogKey: 'phc_x', posthogHost: 'https://eu.i.posthog.com',
  env: { NODE_ENV: 'production' }, fetch: jest.fn(async () => ({ ok: true })), installId: async () => 'install-1', sentry: Sentry, ...over });
const sent = (f: jest.Mock) => f.mock.calls.map((c) => JSON.parse((c[1] as { body: string }).body) as { event: string; distinct_id: string; properties: Record<string, unknown> });

afterEach(() => { resetTelemetryForTests(); jest.clearAllMocks(); });

describe('mobile telemetry (M14.2)', () => {
  it('is disabled in tests: no Sentry, no events, even with keys', async () => {
    const c = cfg({ env: process.env as Record<string, string> });
    await initTelemetry(c);
    telemetry.track('view_product', { product_id: 'p' });
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(c.fetch).not.toHaveBeenCalled();
  });
  it('without a DSN or key nothing is set up', async () => {
    const c = cfg({ sentryDsn: '', posthogKey: '' });
    await initTelemetry(c);
    telemetry.track('view_product', { product_id: 'p' });
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(c.fetch).not.toHaveBeenCalled();
  });
  it('with a DSN, Sentry starts with a scrubber that removes the user and phone numbers', async () => {
    await initTelemetry(cfg());
    const opts = (Sentry.init as jest.Mock).mock.calls[0]![0] as { dsn: string; sendDefaultPii: boolean; beforeSend: (e: unknown) => { user?: unknown; message?: string } };
    expect(opts.dsn).toBe('https://k@o1.ingest.sentry.io/1');
    expect(opts.sendDefaultPii).toBe(false);
    const e = opts.beforeSend({ message: 'otp for 9876543210', user: { id: 'u' } });
    expect(e.user).toBeUndefined();
    expect(e.message).toBe('otp for [phone]');
  });
  it('events go to PostHog with the anonymous install id and no phone or name', async () => {
    const c = cfg();
    await initTelemetry(c);
    telemetry.track('place_order', { order_id: 7, items: 3, total: 250, phone: '+919876543210', name: 'Lakshmi' });
    const [b] = sent(c.fetch as jest.Mock);
    expect(b).toMatchObject({ event: 'place_order', distinct_id: 'install-1', properties: { order_id: 7, items: 3, total: 250, app: 'mobile' } });
    expect(JSON.stringify(b)).not.toMatch(/9876543210|Lakshmi/);
  });
  it('captureError reaches Sentry', async () => {
    await initTelemetry(cfg());
    telemetry.captureError(new Error('boom'));
    expect(Sentry.captureException).toHaveBeenCalled();
  });
});

describe('funnel events are sent from the app (M14.2)', () => {
  it('adding to the cart sends add_to_cart; taking one away does not', async () => {
    const spy = jest.spyOn(telemetry, 'track');
    useCart.getState().change({ variantId: 'v1', productId: 'p1' }, 1);
    useCart.getState().change({ variantId: 'v1', productId: 'p1' }, -1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('add_to_cart', { product_id: 'p1', variant_id: 'v1', qty: 1 });
  });
  it('a placed order sends place_order with its id and size', async () => {
    const spy = jest.spyOn(telemetry, 'track');
    useCart.setState({ cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }] as never });
    const api = { placeOrder: jest.fn(async () => ({ order_id: 41, total: 120, slot_day: '2027-01-04', slot_part: 'morning', moved_from: null })) };
    const { result } = await renderHook(() => usePlaceOrder({ api: api as never, addressId: 'a1', missingRule: 'call', payMode: 'cash' }));
    await waitFor(() => expect(result.current).not.toBeNull());
    await act(async () => { await result.current.place(); });
    expect(spy).toHaveBeenCalledWith('place_order', expect.objectContaining({ order_id: 41, items: 1 }));
  });
});
