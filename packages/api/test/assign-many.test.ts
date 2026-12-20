// M9.4 assign_riders (0027): many billed orders to one rider, all or none. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f4000000-0000-4000-8000-00000000000${n}`;
const [CUST, RIDER, RIDER2, BILLER, PICKER, OWNER] = [1, 2, 3, 4, 5, 6].map(id) as string[] as [string, string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [RIDER]: 'rider', [RIDER2]: 'rider', [BILLER]: 'billing', [PICKER]: 'picker', [OWNER]: 'owner' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const mk = async (status: string) => {
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',1,'A') returning id`, [CUST])).rows[0]!.id;
  return (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,final_total,slot_day,slot_part) values ($1,$2,$3,100,100,'2027-01-06','evening') returning id`, [CUST, a, status])).rows[0]!.id;
};
const assign = (sub: string, ids: number[], rider: string) => as(sub, async () => (await db.query<{ r: number }>(`select public.assign_riders($1::bigint[], $2) r`, [ids, rider])).rows[0]!.r);
const riderOf = async (o: number) => (await db.query<{ rider_id: string | null }>(`select rider_id from orders where id=$1`, [o])).rows[0]!.rider_id;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, RIDER, RIDER2, BILLER, PICKER, OWNER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198884${u.slice(-4)}`]);
  for (const u of [CUST, RIDER, RIDER2, BILLER, PICKER, OWNER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `P${u.slice(-1)}`]);
}, 120_000);

describe('assign_riders', () => {
  it('assigns every billed order to the rider and says how many', async () => {
    const a = await mk('billed'); const b = await mk('billed');
    expect(await assign(BILLER, [a, b], RIDER)).toBe(2);
    expect(await riderOf(a)).toBe(RIDER);
    expect(await riderOf(b)).toBe(RIDER);
  });
  it('one bad order means none are assigned', async () => {
    const good = await mk('billed'); const notBilled = await mk('packed');
    await expect(assign(OWNER, [good, notBilled], RIDER)).rejects.toBeDefined();
    expect(await riderOf(good)).toBeNull();
  });
  it('the target must be a rider; staff roles only; an empty list is refused', async () => {
    const o = await mk('billed');
    await expect(assign(BILLER, [o], CUST)).rejects.toMatchObject(msg('not_a_rider'));
    await expect(assign(PICKER, [o], RIDER)).rejects.toMatchObject(msg('not_allowed'));
    await expect(assign(CUST, [o], RIDER)).rejects.toMatchObject(msg('not_allowed'));
    await expect(assign(BILLER, [], RIDER)).rejects.toMatchObject(msg('nothing_to_assign'));
  });
  it('the rider sees the assigned orders in their run (only their own)', async () => {
    const o = await mk('billed');
    await db.query(`update orders set slot_day = (now() at time zone 'Asia/Kolkata')::date where id=$1`, [o]);
    await assign(OWNER, [o], RIDER2);
    const run = await as(RIDER2, async () => (await db.query<{ r: { orders: { order_id: number }[] } }>(`select public.rider_run() r`)).rows[0]!.r);
    expect(run.orders.map((x) => x.order_id)).toContain(o);
    const other = await as(RIDER, async () => (await db.query<{ r: { orders: { order_id: number }[] } }>(`select public.rider_run() r`)).rows[0]!.r);
    expect(other.orders.map((x) => x.order_id)).not.toContain(o);
  });
  it('riders_list gives staff the riders to choose from', async () => {
    const l = await as(BILLER, async () => (await db.query<{ r: { id: string; name: string }[] }>(`select public.riders_list() r`)).rows[0]!.r);
    expect(l.map((x) => x.id)).toEqual(expect.arrayContaining([RIDER, RIDER2])); // the demo seed rider is in the list too
    expect(l.every((x) => typeof x.id === 'string')).toBe(true);
    await expect(as(CUST, async () => db.query(`select public.riders_list()`))).rejects.toMatchObject(msg('not_allowed'));
  });
});
