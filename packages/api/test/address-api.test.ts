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
