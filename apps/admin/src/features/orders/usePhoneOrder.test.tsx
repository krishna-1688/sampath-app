// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { PhoneOrderError } from '@sampath/api';
import { usePhoneOrder } from './usePhoneOrder';

afterEach(cleanup);
const cust = { id: 'u1', name: 'Meena', phone: '+919876543210', notes: null, blocked: false, addresses: [{ id: 'a1', label: 'home', village: 'Pudhur', landmark: null, km: 3, zone: 'A' }, { id: 'a2', label: 'shop', village: 'Town', landmark: null, km: 1, zone: 'B' }] };
const item = { id: 'p1', name_ta: 'ப', name_en: 'Rice', brand: null, category_id: 1, image: null, available: true, variants: [{ id: 'v1', size: '1 kg', price: 60, mrp: 70, available: true, max_qty: 10 }] };
const quote = { zone: 'A', lines: [{ variant_id: 'v1', qty: 2 }], subtotal: 120, total: 130, delivery_fee: 10, below_min: false, min_order: 100, free_delivery_gap: 0 };
const mk = (over: Record<string, unknown> = {}) => {
  const api = {
    findCustomer: vi.fn().mockResolvedValue(cust), search: vi.fn().mockResolvedValue({ items: [item] }), quote: vi.fn().mockResolvedValue(quote),
    slots: vi.fn().mockResolvedValue([{ day: '2027-01-05', part: 'evening', left: 5, full: false, closed: false, earliest: true }]),
    placePhoneOrder: vi.fn().mockResolvedValue({ order_id: 77, slot_day: '2027-01-05', slot_part: 'evening', total: 130, repeat: false }), ...over,
  };
  const hook = renderHook(() => usePhoneOrder({ api: api as never, newKey: () => 'key-1' }));
  return { api, hook };
};
const ready = async (h: ReturnType<typeof mk>) => {
  await act(async () => { await h.hook.result.current.lookup('98765 43210'); });
  await act(async () => { h.hook.result.current.chooseAddress('a1'); });
  await act(async () => { await h.hook.result.current.search('rice'); });
  await act(async () => { await h.hook.result.current.setQty('v1', 2); });
};

describe('usePhoneOrder', () => {
  it('finds the customer by phone; an unknown phone says not found', async () => {
    const h = mk({ findCustomer: vi.fn().mockResolvedValueOnce(null).mockResolvedValue(cust) });
    await act(async () => { await h.hook.result.current.lookup('9111111111'); });
    expect(h.hook.result.current.notFound).toBe(true);
    await act(async () => { await h.hook.result.current.lookup('9876543210'); });
    expect(h.hook.result.current.customer?.id).toBe('u1');
    expect(h.hook.result.current.notFound).toBe(false);
  });
  it('a customer with one address gets it chosen; with several, none until chosen', async () => {
    const h = mk();
    await act(async () => { await h.hook.result.current.lookup('9876543210'); });
    expect(h.hook.result.current.addressId).toBeNull();
    const one = mk({ findCustomer: vi.fn().mockResolvedValue({ ...cust, addresses: [cust.addresses[0]] }) });
    await act(async () => { await one.hook.result.current.lookup('9876543210'); });
    expect(one.hook.result.current.addressId).toBe('a1');
  });
  it('a blocked customer cannot be ordered for', async () => {
    const h = mk({ findCustomer: vi.fn().mockResolvedValue({ ...cust, blocked: true }) });
    await act(async () => { await h.hook.result.current.lookup('9876543210'); });
    expect(h.hook.result.current.canPlace).toBe(false);
    expect(h.hook.result.current.blocked).toBe(true);
  });
  it('searches products', async () => {
    const h = mk();
    await ready(h);
    expect(h.hook.result.current.results[0]?.name_en).toBe('Rice');
  });
  it('remembers names of found variants for the lines list', async () => {
    const h = mk();
    await ready(h);
    expect(h.hook.result.current.known.v1).toEqual({ name_ta: 'ப', name_en: 'Rice', size: '1 kg' });
  });
  it('setting a quantity keeps lines, asks for a quote with the address zone, and 0 removes the line', async () => {
    const h = mk();
    await ready(h);
    expect(h.hook.result.current.lines).toEqual([{ variant_id: 'v1', qty: 2 }]);
    expect(h.api.quote).toHaveBeenLastCalledWith([{ variant_id: 'v1', qty: 2 }], 'A');
    expect(h.hook.result.current.quote?.total).toBe(130);
    await act(async () => { await h.hook.result.current.setQty('v1', 0); });
    expect(h.hook.result.current.lines).toEqual([]);
    expect(h.hook.result.current.quote).toBeNull();
  });
  it('changing the address re-quotes with the new zone', async () => {
    const h = mk();
    await ready(h);
    await act(async () => { h.hook.result.current.chooseAddress('a2'); });
    expect(h.api.quote).toHaveBeenLastCalledWith([{ variant_id: 'v1', qty: 2 }], 'B');
  });
  it('can place only with a customer, an address, items and a quote above the minimum', async () => {
    const h = mk();
    expect(h.hook.result.current.canPlace).toBe(false);
    await ready(h);
    expect(h.hook.result.current.canPlace).toBe(true);
    const low = mk({ quote: vi.fn().mockResolvedValue({ ...quote, below_min: true }) });
    await ready(low);
    expect(low.hook.result.current.canPlace).toBe(false);
  });
  it('places the order with the chosen rules, slot and one key, then reports the order number', async () => {
    const h = mk();
    await ready(h);
    await act(async () => { h.hook.result.current.setMissingRule('replace'); h.hook.result.current.setPayMode('upi'); h.hook.result.current.setSlot({ day: '2027-01-05', part: 'evening' }); });
    await act(async () => { await h.hook.result.current.place(); });
    expect(h.api.placePhoneOrder).toHaveBeenCalledWith({ userId: 'u1', addressId: 'a1', lines: [{ variant_id: 'v1', qty: 2 }], missingRule: 'replace', payMode: 'upi', slot: { day: '2027-01-05', part: 'evening' }, key: 'key-1' });
    expect(h.hook.result.current.placed?.order_id).toBe(77);
  });
  it('a double tap on Place order sends once', async () => {
    let release!: () => void;
    const h = mk({ placePhoneOrder: vi.fn(() => new Promise((r) => { release = () => r({ order_id: 1, slot_day: 'd', slot_part: 'evening', total: 1, repeat: false }); })) });
    await ready(h);
    await act(async () => { void h.hook.result.current.place(); void h.hook.result.current.place(); });
    expect(h.api.placePhoneOrder).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
  });
  it('a refusal shows its code and keeps the same key for a retry', async () => {
    const h = mk({ placePhoneOrder: vi.fn().mockRejectedValueOnce(new PhoneOrderError('no_slot', 'x')).mockResolvedValue({ order_id: 5, slot_day: 'd', slot_part: 'evening', total: 1, repeat: false }) });
    await ready(h);
    await act(async () => { await h.hook.result.current.place(); });
    expect(h.hook.result.current.error).toBe('no_slot');
    expect(h.hook.result.current.placed).toBeNull();
    await act(async () => { await h.hook.result.current.place(); });
    expect(h.api.placePhoneOrder).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'key-1' }));
    expect(h.hook.result.current.placed?.order_id).toBe(5);
  });
  it('reset starts a fresh order', async () => {
    const h = mk();
    await ready(h);
    await act(async () => { await h.hook.result.current.place(); });
    act(() => h.hook.result.current.reset());
    expect(h.hook.result.current.customer).toBeNull();
    expect(h.hook.result.current.lines).toEqual([]);
    expect(h.hook.result.current.placed).toBeNull();
  });
});

describe('usePhoneOrder failures', () => {
  it('a failed lookup or search sets an error instead of throwing', async () => {
    const h = mk({ findCustomer: vi.fn().mockRejectedValue(new Error('x')), search: vi.fn().mockRejectedValue(new Error('x')) });
    await act(async () => { await h.hook.result.current.lookup('9876543210'); });
    expect(h.hook.result.current.error).toBe('unknown');
    await act(async () => { await h.hook.result.current.search('rice'); });
    expect(h.hook.result.current.error).toBe('unknown');
  });
});
