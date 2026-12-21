import { describe, it, expect } from 'vitest';
import { RpcError, type RpcPort } from '../src';
import { addressApi, AddressError } from '../src/address';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a) => fn(n, a) as never });
const input = { label: 'home', village: 'V', landmark: 'temple', lat: 11.01, lng: 78.0 };

describe('addressApi.save', () => {
  it('sends only the pin and the descriptive text, never km, zone or fee', async () => {
    const calls: Record<string, unknown>[] = [];
    const api = addressApi(port((_n, a) => (calls.push(a), { status: 'ok', address_id: 'x', zone: 'A', km: 1, fee: 10, min_order: 300, free_above: 500 })));
    const r = await api.save(input);
    expect(r.status).toBe('ok');
    expect(Object.keys(calls[0]!).sort()).toEqual(['p_alt_phone', 'p_label', 'p_landmark', 'p_lat', 'p_lng', 'p_village']);
  });
  it('returns not_serviceable as a result, not an error', async () => {
    const r = await addressApi(port(() => ({ status: 'not_serviceable', km: 55 }))).save(input);
    expect(r).toEqual({ status: 'not_serviceable', km: 55 });
  });
  it.each([['bad_pin'], ['shop_location_not_set'], ['login_required']])('maps %s to a typed error', async (code) => {
    await expect(addressApi(port(() => { throw new RpcError('save_address', code); })).save(input)).rejects.toMatchObject({ code });
  });
  it('anything else is "unknown"', async () => {
    await expect(addressApi(port(() => { throw new Error('net'); })).save(input)).rejects.toBeInstanceOf(AddressError);
  });
});

describe('addressApi.zoneForPin', () => {
  it('asks only with the pin', async () => {
    const seen: unknown[] = [];
    const api = addressApi(port((n, a) => (seen.push([n, a]), { status: 'ok', zone: 'A', km: 1, fee: 10, min_order: 300, free_above: 500 })));
    await api.zoneForPin(11.01, 78);
    expect(seen).toEqual([['zone_for_pin', { p_lat: 11.01, p_lng: 78 }]]);
  });
  it('maps errors', async () => {
    await expect(addressApi(port(() => { throw new RpcError('zone_for_pin', 'bad_pin'); })).zoneForPin(99, 0)).rejects.toMatchObject({ code: 'bad_pin' });
  });
});

describe('addressApi manage (M6.5)', () => {
  it('sends set default, edit and delete with the address id', async () => {
    const seen: unknown[] = [];
    const api = addressApi(port((n, a) => (seen.push([n, a]), null)));
    await api.setDefault('a1');
    await api.update('a1', { label: 'home', village: 'Melur', landmark: 'near the temple', altPhone: undefined });
    await api.remove('a1');
    expect(seen).toEqual([
      ['set_default_address', { p_id: 'a1' }],
      ['update_address', { p_id: 'a1', p_label: 'home', p_village: 'Melur', p_landmark: 'near the temple', p_alt_phone: null }],
      ['delete_address', { p_id: 'a1' }]]);
  });
  it.each([['address_in_use'], ['no_such_address'], ['bad_landmark'], ['label_required']])('maps %s to a typed error', async (code) => {
    await expect(addressApi(port(() => { throw new RpcError('delete_address', code); })).remove('a1')).rejects.toMatchObject({ code });
  });
});
