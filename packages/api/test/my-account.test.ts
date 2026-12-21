// M14.7a/j (design 25): the Account screen's header and help rows read one RPC, my_account() (0049).
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase, accountApi, type RpcPort } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [ME, OTHER] = ['fd200000-0000-4000-8000-000000000001', 'fd200000-0000-4000-8000-000000000002'];
type Acc = { name: string | null; phone: string | null; since: string | null; shop_phone: string | null; monthly: { name: string; items: number; remind_day: number | null } | null };
const as = async <T>(sub: string | null, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub, user_role: 'customer' }) : '']);
  await db.exec(sub ? 'set role authenticated' : 'set role anon'); try { return await fn(); } finally { await db.exec('reset role'); }
};
const me = (by: string | null = ME) => as(by, async () => (await db.query<{ r: Acc }>('select public.my_account() r')).rows[0]!.r);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [ME, OTHER].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944477000${i}`]);
}, 120_000);
beforeEach(async () => {
  await db.query(`delete from orders where user_id = any($1::uuid[])`, [[ME, OTHER]]);
  await db.query(`delete from saved_lists where user_id = any($1::uuid[])`, [[ME, OTHER]]);
  await db.query(`update profiles set name = null where id = any($1::uuid[])`, [[ME, OTHER]]);
  await db.query(`insert into settings (key, value) values ('shop_phone', 'null'::jsonb) on conflict (key) do update set value = excluded.value`);
});

describe('my_account (0049)', () => {
  it('gives my name and phone, and no "since" date before the first order', async () => {
    await db.query(`update profiles set name = 'Lakshmi' where id = $1`, [ME]);
    const a = await me();
    expect(a.name).toBe('Lakshmi');
    expect(a.phone).toBe('+919444770000');
    expect(a.since).toBeNull();
    expect(a.monthly).toBeNull();
  });
  it('"with us since" is the day of my first order', async () => {
    await db.query(`insert into orders (user_id, status, created_at) values ($1,'delivered','2026-10-05T06:00:00Z'), ($1,'placed','2026-12-01T06:00:00Z')`, [ME]);
    await db.query(`insert into orders (user_id, status, created_at) values ($1,'delivered','2026-01-01T06:00:00Z')`, [OTHER]);
    expect((await me()).since).toBe('2026-10-05');
  });
  it('shows the shop number only once the owner has set it (it is not in any document yet)', async () => {
    expect((await me()).shop_phone).toBeNull();
    await db.query(`update settings set value = '"+914328000000"'::jsonb where key = 'shop_phone'`);
    expect((await me()).shop_phone).toBe('+914328000000');
  });
  it('includes my newest monthly list with its item count and reminder day', async () => {
    await db.query(`insert into saved_lists (user_id, name, items, remind_day, created_at) values ($1,'Old','[{"q":1}]',null,'2026-11-01'), ($1,'Monthly','[{"q":1},{"q":2},{"q":3}]',1,'2026-12-01')`, [ME]);
    await db.query(`insert into saved_lists (user_id, name, items) values ($1,'Theirs','[]')`, [OTHER]);
    expect((await me()).monthly).toEqual({ name: 'Monthly', items: 3, remind_day: 1 });
  });
  it('never shows another customer\'s data', async () => {
    await db.query(`update profiles set name = 'Other' where id = $1`, [OTHER]);
    expect((await me()).name).toBeNull();
  });
  it('needs a signed-in user', async () => {
    await expect(me(null)).rejects.toThrow();
  });
  it('the typed wrapper calls my_account', async () => {
    const calls: unknown[] = [];
    const port: RpcPort = { rpc: async (fn: string, args?: unknown) => { calls.push([fn, args]); return { name: 'L' } as never; } } as RpcPort;
    expect(await accountApi(port).me()).toEqual({ name: 'L' });
    expect(calls).toEqual([['my_account', {}]]);
  });
});

// M14.7b (design 2 "Rather order by phone? Call the shop"): the shop number is public, before sign-in too (0050).
describe('shop_contact (0050)', () => {
  const contact = (by: string | null) => as(by, async () => (await db.query<{ r: { phone: string | null } }>('select public.shop_contact() r')).rows[0]!.r);
  it('anyone, signed in or not, gets the shop number once it is set, null before', async () => {
    expect((await contact(null)).phone).toBeNull();
    await db.query(`update settings set value = '"+914328000000"'::jsonb where key = 'shop_phone'`);
    expect((await contact(null)).phone).toBe('+914328000000');
    expect((await contact(ME)).phone).toBe('+914328000000');
  });
  it('the typed wrapper calls shop_contact', async () => {
    const calls: unknown[] = [];
    const port = { rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); return { phone: null } as never; } } as RpcPort;
    expect(await accountApi(port).shop()).toEqual({ phone: null });
    expect(calls).toEqual([['shop_contact', {}]]);
  });
});

