// Checks the private `lists` bucket rules on the live project (M11.1). Run: cd apps/mobile && node scripts/check-lists-bucket.mjs
// Uses the five test users (OTP 123456): 01 customer, 02 rider, 05 owner. Test uploads are removed at the end. Remove the test users before the pilot (D-014).
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const mk = () => createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const login = async (phone) => { const c = mk(); await c.auth.signInWithOtp({ phone }); const v = await c.auth.verifyOtp({ phone, token: '123456', type: 'sms' }); if (v.error) throw v.error; return { c, id: v.data.user.id }; };
const jpeg = (n) => new Blob([new Uint8Array(n)], { type: 'image/jpeg' });
let bad = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) bad++; };

const a = await login('+919999900001'); // customer A
const b = await login('+919999900002'); // another signed-in user (rider), not staff for photos
const o = await login('+919999900005'); // owner
const anon = mk();
const mine = `${a.id}/check/1.jpg`;

check('customer uploads into own folder', !(await a.c.storage.from('lists').upload(mine, jpeg(2000), { contentType: 'image/jpeg' })).error);
check('customer cannot write into another folder', !!(await a.c.storage.from('lists').upload(`${b.id}/check/x.jpg`, jpeg(2000), { contentType: 'image/jpeg' })).error);
check('files over 1 MB are refused', !!(await a.c.storage.from('lists').upload(`${a.id}/check/big.jpg`, jpeg(1048577), { contentType: 'image/jpeg' })).error);
check('only JPEG is accepted', !!(await a.c.storage.from('lists').upload(`${a.id}/check/x.png`, new Blob([new Uint8Array(100)], { type: 'image/png' }), { contentType: 'image/png' })).error);
check('customer reads own photo', !(await a.c.storage.from('lists').download(mine)).error);
check('another user cannot read it', !!(await b.c.storage.from('lists').download(mine)).error);
check('owner (staff) can read it', !(await o.c.storage.from('lists').download(mine)).error);
check('anon cannot read it', !!(await anon.storage.from('lists').download(mine)).error);
check('anon cannot upload', !!(await anon.storage.from('lists').upload(`${a.id}/check/anon.jpg`, jpeg(100), { contentType: 'image/jpeg' })).error);
const removed = await a.c.storage.from('lists').remove([mine]);
check('customer can remove own upload', !removed.error && removed.data.length === 1);
// (a download right after a remove can still be served from the CDN cache, so the remove result is the check)
process.exit(bad ? 1 : 0);
