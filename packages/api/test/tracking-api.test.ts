// D-037: the thin wrappers around the live position functions (0057).
import { describe, expect, it } from 'vitest';
import { cashApi, ordersApi, riderApi } from '../src';
import type { RpcPort } from '../src/port';

const calls: [string, unknown][] = [];
const port = (answer: unknown): RpcPort => ({ rpc: async (n, a = {}) => { calls.push([n, a]); return answer as never; } });

describe('live rider position', () => {
  it('sharePosition sends the place and passes on "stop"', async () => {
    calls.length = 0;
    expect(await riderApi(port(true)).sharePosition(11.19, 78.87)).toBe(true);
    expect(calls).toEqual([['rider_share_position', { p_lat: 11.19, p_lng: 78.87 }]]);
    expect(await riderApi(port(false)).sharePosition(11.19, 78.87)).toBe(false);
  });
  it('riderPosition gives the rider, the house and the age, or null', async () => {
    calls.length = 0;
    const r = await ordersApi(port({ lat: '11.19', lng: 78.87, seconds_ago: 12, house_lat: 11.2, house_lng: 78.9 })).riderPosition(7);
    expect(calls).toEqual([['order_rider_position', { p_order_id: 7 }]]);
    expect(r).toEqual({ rider: { lat: 11.19, lng: 78.87 }, house: { lat: 11.2, lng: 78.9 }, secondsAgo: 12 });
    expect(await ordersApi(port(null)).riderPosition(7)).toBeNull();
  });
  it('an address without a pin gives no house', async () => {
    expect((await ordersApi(port({ lat: 11.19, lng: 78.87, seconds_ago: 1, house_lat: null, house_lng: null })).riderPosition(7))!.house).toBeNull();
  });
  it('ridersLive keeps riders who do not share, without a place', async () => {
    const r = await cashApi(port([{ rider_id: 'a', name: 'Arun', phone: '+91', out: 2, lat: 11.19, lng: 78.87, seconds_ago: 30, km: '1.2' },
      { rider_id: 'b', name: null, phone: '+92', out: 1, lat: null, lng: null, seconds_ago: null, km: null }])).ridersLive();
    expect(r).toEqual([{ rider_id: 'a', name: 'Arun', phone: '+91', out: 2, at: { lat: 11.19, lng: 78.87 }, seconds_ago: 30, km: 1.2 },
      { rider_id: 'b', name: null, phone: '+92', out: 1, at: null, seconds_ago: null, km: null }]);
  });
});
