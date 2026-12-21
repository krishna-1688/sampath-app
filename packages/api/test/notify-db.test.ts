// M13.1 / M13.2 database side (0040): device tokens, the notify outbox and notify_claim.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `ff000000-0000-4000-8000-00000000000${n}`;
const [CUST, OTHER, RIDER, BILLER] = [1, 2, 3, 4].map(id) as [string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [OTHER]: 'customer', [RIDER]: 'rider', [BILLER]: 'billing' };
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
const reg = (u: string, token: string) => as(u, () => db.query(`select public.register_device($1,'android')`, [token]));
const tokens = async (u: string) => (await db.query<{ token: string }>(`select token from device_tokens where user_id=$1 order by token`, [u])).rows.map((r) => r.token);
type Ctx = { outbox_id: number; kind: string; order: { id: number; total: number | null; slot_day: string | null; slot_part: string | null }; changes: number; rider_name: string | null; today: string; recipients: { user_id: string; role: string; lang: string; tokens: string[] }[] };
const claim = async (limit = 50) => (await db.query<{ r: Ctx[] }>(`select public.notify_claim($1) r`, [limit])).rows[0]!.r;
const outbox = async () => (await db.query<{ kind: string; ref: string }>(`select kind, ref from notify_outbox order by id`)).rows;
const mkOrder = async (status: string, o: { kind?: string; rider?: string | null } = {}) => (await db.query<{ id: number }>(
  `insert into orders (user_id, kind, status, slot_day, slot_part, est_total, final_total, rider_id) values ($1,$2,$3,'2027-01-05','morning',500,520,$4) returning id`, [CUST, o.kind ?? 'items', status, o.rider ?? null])).rows[0]!.id;
const event = async (order: number, status: string) => (await db.query<{ id: number }>(`insert into order_events (order_id, status, by_user) values ($1,$2,$3) returning id`, [order, status, BILLER])).rows[0]!.id;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, OTHER, RIDER, BILLER]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944464${u.slice(-4)}`]);
  for (const u of [CUST, OTHER, RIDER, BILLER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  await db.query(`update profiles set lang='en' where id=$1`, [OTHER]);
}, 120_000);

describe('device tokens (M13.1)', () => {
  it('the same token twice is one row', async () => {
    await reg(CUST, 'ExpoPushToken[a]'); await reg(CUST, 'ExpoPushToken[a]');
    expect(await tokens(CUST)).toEqual(['ExpoPushToken[a]']);
  });
  it('a second phone adds a second token', async () => {
    await reg(CUST, 'ExpoPushToken[b]');
    expect(await tokens(CUST)).toEqual(['ExpoPushToken[a]', 'ExpoPushToken[b]']);
  });
  it('the token moves to the new user when another person logs in on that phone', async () => {
    await reg(OTHER, 'ExpoPushToken[a]');
    expect(await tokens(OTHER)).toEqual(['ExpoPushToken[a]']);
    expect(await tokens(CUST)).toEqual(['ExpoPushToken[b]']);
  });
  it('sign out removes only my own token; someone else\'s stays', async () => {
    await as(CUST, () => db.query(`select public.unregister_device('ExpoPushToken[a]')`));
    expect(await tokens(OTHER)).toEqual(['ExpoPushToken[a]']);
    await as(CUST, () => db.query(`select public.unregister_device('ExpoPushToken[b]')`));
    expect(await tokens(CUST)).toEqual([]);
  });
  it('refuses an empty token', async () => {
    await expect(reg(CUST, '  ')).rejects.toSatisfy((e: { message: string }) => e.message.includes('bad_token'));
  });
  it('invalid tokens can be dropped only by the service role', async () => {
    for (const role of ['anon', 'authenticated']) expect((await db.query<{ ok: boolean }>(`select has_function_privilege('${role}','public.drop_device_tokens(text[])','execute') ok`)).rows[0]!.ok).toBe(false);
    expect((await db.query<{ n: number }>(`select public.drop_device_tokens(array['ExpoPushToken[a]']) n`)).rows[0]!.n).toBe(1);
    expect(await tokens(OTHER)).toEqual([]);
  });
});

describe('notify outbox and triggers (M13.2)', () => {
  it('queues an entry for placed, packed, out, returned, delivered and priced, one per event', async () => {
    const o = await mkOrder('placed');
    for (const s of ['placed', 'picking', 'packed', 'billed', 'out', 'returned', 'delivered', 'priced', 'cancelled']) await event(o, s);
    expect((await outbox()).map((r) => r.kind)).toEqual(['placed', 'packed', 'out', 'returned', 'delivered', 'priced']);
  });
  it('is not readable by customers or staff through the API', async () => {
    for (const u of [CUST, BILLER]) await expect(as(u, () => db.query(`select * from notify_outbox`))).rejects.toSatisfy((e: { message: string }) => e.message.includes('permission denied'));
    await expect(as(CUST, () => db.query(`select public.notify_claim(5)`))).rejects.toSatisfy((e: { message: string }) => e.message.includes('permission denied'));
  });
  it('queues "run assigned" for the rider when an order gets a rider', async () => {
    await db.exec('delete from notify_outbox');
    const o = await mkOrder('billed');
    await db.query(`update orders set rider_id=$2 where id=$1`, [o, RIDER]);
    await db.query(`update orders set rider_id=$2 where id=$1`, [o, RIDER]); // same rider again: nothing new
    expect(await outbox()).toEqual([{ kind: 'run_assigned', ref: `${o}:${RIDER}` }]);
  });
});

describe('notify_claim (M13.2)', () => {
  it('gives the customer\'s language and tokens, the order, and marks entries claimed so a second call sends nothing', async () => {
    await db.exec('delete from notify_outbox');
    await db.exec('delete from device_tokens');
    await reg(CUST, 'ExpoPushToken[c1]'); await reg(CUST, 'ExpoPushToken[c2]');
    const o = await mkOrder('placed');
    await event(o, 'placed');
    const first = await claim();
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ kind: 'placed', order: { id: o, total: 520, slot_day: '2027-01-05', slot_part: 'morning' } });
    expect(first[0]!.recipients).toEqual([{ user_id: CUST, role: 'customer', lang: 'ta', tokens: ['ExpoPushToken[c1]', 'ExpoPushToken[c2]'] }]);
    expect(await claim()).toEqual([]);
  });
  it('a person with no token is still listed (so the function can skip them), not an error', async () => {
    await db.exec('delete from device_tokens');
    const o = await mkOrder('delivered');
    await event(o, 'delivered');
    const [c] = await claim();
    expect(c!.recipients[0]).toMatchObject({ user_id: CUST, tokens: [] });
  });
  it('packed counts the lines that were missing or swapped', async () => {
    const o = await mkOrder('packed');
    const v = (await db.query<{ id: string }>(`select id from variants limit 3`)).rows;
    const st = ['ok', 'missing', 'swapped'];
    for (const [i, row] of v.entries()) await db.query(`insert into order_items (order_id, variant_id, qty, price, line_status) values ($1,$2,1,10,$3)`, [o, row.id, st[i]]);
    await event(o, 'packed');
    expect((await claim())[0]).toMatchObject({ kind: 'packed', changes: 2 });
  });
  it('run assigned goes to the rider, with the rider\'s own tokens', async () => {
    await reg(RIDER, 'ExpoPushToken[r1]');
    const o = await mkOrder('billed');
    await db.query(`update orders set rider_id=$2 where id=$1`, [o, RIDER]);
    const [c] = await claim();
    expect(c).toMatchObject({ kind: 'run_assigned', order: { id: o } });
    expect(c!.recipients).toEqual([{ user_id: RIDER, role: 'rider', lang: 'ta', tokens: ['ExpoPushToken[r1]'] }]);
  });
  it('out names the rider; the limit is respected', async () => {
    const o = await mkOrder('out', { rider: RIDER });
    await event(o, 'out');
    const o2 = await mkOrder('delivered'); await event(o2, 'delivered');
    const o3 = await mkOrder('delivered'); await event(o3, 'delivered');
    const got = await claim(2);
    expect(got).toHaveLength(2);
    expect(got[0]).toMatchObject({ kind: 'out', rider_name: 'N3' });
    expect(await claim(5)).toHaveLength(1);
  });
});
