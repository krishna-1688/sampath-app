// Calls the live project the way the app does, as the test customer. Run: node scripts/smoke-live.mjs (reads apps/mobile/.env.local)
import { readFileSync } from 'node:fs';
import { createClient } from '../apps/mobile/node_modules/@supabase/supabase-js/dist/index.mjs';
const env = Object.fromEntries(readFileSync('apps/mobile/.env.local', 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const sb = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const show = (name, r) => console.log(name.padEnd(22), r.error ? `ERROR ${r.error.message}` : `ok ${JSON.stringify(r.data).slice(0, 90)}`);

show('home_feed (signed out)', await sb.rpc('home_feed', { p_zone: 'A' }));
show('search "dal"', await sb.rpc('search_products', { q: 'dal', p_limit: 3, p_offset: 0 }));
await sb.auth.signInWithOtp({ phone: '+919999900001' });
const v = await sb.auth.verifyOtp({ phone: '+919999900001', token: '123456', type: 'sms' });
console.log('sign in'.padEnd(22), v.error ? `ERROR ${v.error.message}` : 'ok');
show('my_addresses', await sb.rpc('my_addresses'));
show('my_orders', await sb.rpc('my_orders', { p_kind: 'items', p_limit: 20 }));
show('available_slots', await sb.rpc('available_slots', { p_kind: 'cart' }));
show('zone_for_pin', await sb.rpc('zone_for_pin', { p_lat: 11.0, p_lng: 78.0 }));
const ids = (await sb.rpc('home_feed', { p_zone: 'A' })).data;
console.log('home sections:', Array.isArray(ids) ? ids.length : ids);
