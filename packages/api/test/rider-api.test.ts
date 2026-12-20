import { describe, expect, it } from 'vitest';
import { riderApi } from '../src/rider';
import type { RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('riderApi.run (M12.1/M12.2)', () => {
  it('turns the numeric strings Postgres sends into numbers', async () => {
    const r = await riderApi(port(() => ({ orders: [{ order_id: 7, status: 'billed', village: 'Melur', landmark: 'Temple', km: '0.60', total: '752.00', pay_mode: 'upi', paid_upi: '0', paid_cash: '0', name: 'Lakshmi', phone: '+919999900001' }], delivered: 2, collected: '1410.00', to_collect: '6020.50' }))).run();
    expect(r.orders[0]).toMatchObject({ order_id: 7, km: 0.6, total: 752, paid_upi: 0 });
    expect(r).toMatchObject({ delivered: 2, collected: 1410, to_collect: 6020.5 });
  });
  it('a missing km stays null, an empty run is empty', async () => {
    const r = await riderApi(port(() => ({ orders: [{ order_id: 1, status: 'out', km: null, total: 10, paid_upi: 0, paid_cash: 0 }], delivered: 0, collected: 0, to_collect: 10 }))).run();
    expect(r.orders[0]!.km).toBeNull();
    expect((await riderApi(port(() => ({ orders: [], delivered: 0, collected: 0, to_collect: 0 }))).run()).orders).toEqual([]);
  });
  it('markLoaded sets each billed order to out, one by one, and reports the ones that failed', async () => {
    const calls: unknown[] = [];
    const api = riderApi(port((n, a) => { calls.push([n, a.p_order_id, a.p_to]); if (a.p_order_id === 2) throw new Error('invalid_transition'); return 'out'; }));
    const r = await api.markLoaded([1, 2, 3]);
    expect(calls).toEqual([['set_order_status', 1, 'out'], ['set_order_status', 2, 'out'], ['set_order_status', 3, 'out']]);
    expect(r).toEqual({ done: [1, 3], failed: [2] });
  });
});

describe('riderApi.stop and failDelivery (M12.3)', () => {
  it('stop converts numbers and keeps the pin', async () => {
    const r = await riderApi(port(() => ({ order: { id: 7, status: 'out', total: '752.00', pay_mode: 'upi', paid_upi: '0', paid_cash: '0', name: 'Lakshmi', phone: '+91', alt_phone: null, village: 'Melur', landmark: 'Temple', lat: 11.2, lng: 78.9, km: '0.60', tries: 1 }, items: [{ name_ta: 'எண்ணெய்', name_en: 'Oil', size: '1 L', qty: 2, swapped: false }] }))).stop(7);
    expect(r.order).toMatchObject({ id: 7, total: 752, km: 0.6, lat: 11.2, lng: 78.9, tries: 1 });
    expect(r.items[0]).toMatchObject({ name_en: 'Oil', qty: 2, swapped: false });
  });
  it('failDelivery sends the reason and returns the new status', async () => {
    const calls: unknown[] = [];
    const r = await riderApi(port((n, a) => (calls.push([n, a]), { order_id: 7, status: 'returned', cod_blocked: false, repeat: false }))).failDelivery(7, 'not_home');
    expect(calls).toEqual([['report_failed_delivery', { p_order_id: 7, p_reason: 'not_home' }]]);
    expect(r).toEqual({ status: 'returned', codBlocked: false });
  });
  it('a second failure reports cancelled and the flag', async () => {
    const r = await riderApi(port(() => ({ order_id: 7, status: 'cancelled', cod_blocked: true, repeat: false }))).failDelivery(7, 'refused');
    expect(r).toEqual({ status: 'cancelled', codBlocked: true });
  });
});

describe('riderApi.recordPayment (M12.4)', () => {
  it('sends upi, cash and the reason', async () => {
    const calls: unknown[] = [];
    const r = await riderApi(port((n, a) => (calls.push([n, a]), { order_id: 7, status: 'delivered', repeat: false }))).recordPayment(7, 500, 252, 'short');
    expect(calls).toEqual([['record_payment', { p_order_id: 7, p_upi: 500, p_cash: 252, p_reason: 'short' }]]);
    expect(r).toEqual({ status: 'delivered', repeat: false });
  });
  it('a repeat is reported as such', async () => {
    const r = await riderApi(port(() => ({ order_id: 7, status: 'delivered', repeat: true }))).recordPayment(7, 752, 0);
    expect(r.repeat).toBe(true);
  });
});
