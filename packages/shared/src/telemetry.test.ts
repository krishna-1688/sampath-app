import { describe, expect, it, vi } from 'vitest';
import { cleanProps, createTelemetry, isTestEnv, posthogSink, scrubErrorEvent, scrubText, FUNNEL_EVENTS } from './telemetry';

describe('telemetry (M14.2)', () => {
  it('has exactly the four funnel events', () => {
    expect([...FUNNEL_EVENTS]).toEqual(['view_product', 'add_to_cart', 'place_order', 'submit_list']);
  });

  it('events carry no phone number or name: only the allowed fields survive', () => {
    const p = cleanProps('place_order', { order_id: 41, items: 6, total: 512.5, phone: '+919876543210', name: 'Lakshmi', customer_name: 'Lakshmi', address: 'near the temple', landmark: 'x' });
    expect(p).toEqual({ order_id: 41, items: 6, total: 512.5 });
  });
  it('an allowed field that holds a phone number is dropped too', () => {
    expect(cleanProps('view_product', { product_id: '9876543210' })).toEqual({});
    expect(cleanProps('view_product', { product_id: 'call me on 98765 43210' })).toEqual({});
    expect(cleanProps('view_product', { product_id: 'a1b2c3d4-0000-4000-8000-000000000001' })).toEqual({ product_id: 'a1b2c3d4-0000-4000-8000-000000000001' });
  });
  it('objects and arrays are never sent', () => {
    expect(cleanProps('add_to_cart', { product_id: 'p', variant_id: { phone: '1' } as never, qty: 2 })).toEqual({ product_id: 'p', qty: 2 });
  });

  it('disabled: nothing reaches the sinks', () => {
    const sink = { event: vi.fn(), error: vi.fn() };
    const tm = createTelemetry({ enabled: false, sinks: [sink] });
    tm.track('view_product', { product_id: 'p' });
    tm.captureError(new Error('x'));
    expect(sink.event).not.toHaveBeenCalled();
    expect(sink.error).not.toHaveBeenCalled();
  });
  it('is off under the test runners', () => {
    expect(isTestEnv({ VITEST: 'true' })).toBe(true);
    expect(isTestEnv({ JEST_WORKER_ID: '1' })).toBe(true);
    expect(isTestEnv({ NODE_ENV: 'test' })).toBe(true);
    expect(isTestEnv({ NODE_ENV: 'production' })).toBe(false);
    expect(isTestEnv(process.env)).toBe(true);
  });
  it('enabled: sends cleaned funnel events; ignores unknown names; a failing sink never breaks the app', () => {
    const sink = { event: vi.fn(), error: vi.fn() };
    const bad = { event: () => { throw new Error('down'); }, error: () => { throw new Error('down'); } };
    const tm = createTelemetry({ enabled: true, sinks: [bad, sink] });
    tm.track('add_to_cart', { product_id: 'p', variant_id: 'v', qty: 1, phone: '9876543210' });
    tm.track('login' as never, { a: 1 });
    expect(() => tm.captureError(new Error('boom'))).not.toThrow();
    expect(sink.event).toHaveBeenCalledTimes(1);
    expect(sink.event).toHaveBeenCalledWith('add_to_cart', { product_id: 'p', variant_id: 'v', qty: 1 });
    expect(sink.error).toHaveBeenCalledTimes(1);
  });

  it('scrubText hides phone numbers in error messages', () => {
    expect(scrubText('OTP failed for +91 98765 43210 at 10:30')).toBe('OTP failed for [phone] at 10:30');
    expect(scrubText('order 41 total 512')).toBe('order 41 total 512');
  });
  it('scrubErrorEvent drops the user and request data and hides phones in messages', () => {
    const e = scrubErrorEvent({ message: 'call 9876543210', user: { id: 'u', phone: '+919876543210' }, request: { cookies: 'x' },
      exception: { values: [{ value: 'login +919876543210 failed' }] }, breadcrumbs: [{ message: 'typed 9876543210' }] });
    expect(e.user).toBeUndefined();
    expect(e.request).toBeUndefined();
    expect(e.message).toBe('call [phone]');
    expect(e.exception!.values![0]!.value).toBe('login [phone] failed');
    expect(e.breadcrumbs![0]!.message).toBe('typed [phone]');
  });

  it('posthog sink posts one capture with an anonymous id, never a user id', async () => {
    const fetch = vi.fn(async () => ({ ok: true }));
    const sink = posthogSink({ key: 'phc_x', host: 'https://eu.i.posthog.com/', distinctId: 'install-123', fetch: fetch as never, app: 'mobile' });
    sink!.event('view_product', { product_id: 'p' });
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledWith('https://eu.i.posthog.com/capture/', expect.objectContaining({ method: 'POST' }));
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body).toMatchObject({ api_key: 'phc_x', event: 'view_product', distinct_id: 'install-123', properties: { product_id: 'p', app: 'mobile' } });
  });
  it('posthog sink is absent without a key', () => {
    expect(posthogSink({ key: '', host: 'https://eu.i.posthog.com', distinctId: 'i', fetch: vi.fn() as never, app: 'admin' })).toBeNull();
  });
});
