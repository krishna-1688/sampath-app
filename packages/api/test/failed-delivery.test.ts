// M12.3 report_failed_delivery + profile column grants (0023). PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f1000000-0000-4000-8000-00000000000${n}`;
const [CUST, RIDER, RIDER2, OWNER] = [1, 2, 3, 4].map(id) as [string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [RIDER]: 'rider', [RIDER2]: 'rider', [OWNER]: 'owner' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });

const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const fail = (sub: string, orderId: number, reason: string | null) =>
  as(sub, async () => (await db.query<{ r: { status: string; cod_blocked: boolean } }>(`select public.report_failed_delivery($1,$2) r`, [orderId, reason])).rows[0]!.r);
const mkOrder = async (status = 'out', rider = RIDER) => {
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',1,'A') returning id`, [CUST])).rows[0]!.id;
  return (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,final_total,rider_id,slot_day,slot_part) values ($1,$2,$3,500,500,$4,'2027-01-04','evening') returning id`, [CUST, a, status, rider])).rows[0]!.id;
};
const status = async (o: number) => (await db.query<{ status: string }>(`select status from orders where id=$1`, [o])).rows[0]!.status;
const flagged = async () => (await db.query<{ cod_blocked: boolean }>(`select cod_blocked from profiles where id=$1`, [CUST])).rows[0]!.cod_blocked;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, RIDER, RIDER2, OWNER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198881${u.slice(-4)}`]);
  for (const u of [CUST, RIDER, RIDER2, OWNER]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
}, 120_000);

describe('report_failed_delivery', () => {
  it('first failure: the order goes to returned with the reason, the customer is not flagged', async () => {
    const o = await mkOrder();
    expect(await fail(RIDER, o, 'not_home')).toMatchObject({ status: 'returned', cod_blocked: false });
    expect(await status(o)).toBe('returned');
    expect((await db.query<{ reason: string }>(`select reason from order_events where order_id=$1 and status='returned'`, [o])).rows[0]!.reason).toBe('not_home');
    expect(await flagged()).toBe(false);
  });
  it('second failure of the same order (after the shop re-slotted it): cancelled and the customer is flagged no cash on delivery', async () => {
    const o = await mkOrder();
    await fail(RIDER, o, 'not_home');
    await db.query(`update orders set status='out' where id=$1`, [o]); // the shop put it back in a slot and it went out again
    expect(await fail(RIDER, o, 'refused')).toMatchObject({ status: 'cancelled', cod_blocked: true });
    expect(await status(o)).toBe('cancelled');
    expect(await flagged()).toBe(true);
    const ev = (await db.query<{ status: string }>(`select status from order_events where order_id=$1 order by id`, [o])).rows.map((r) => r.status);
    expect(ev.slice(-3)).toEqual(['returned', 'returned', 'cancelled']);
  });
  it('a reason is required and must be one of the three', async () => {
    const o = await mkOrder();
    await expect(fail(RIDER, o, null)).rejects.toMatchObject(msg('reason_required'));
    await expect(fail(RIDER, o, '  ')).rejects.toMatchObject(msg('reason_required'));
    await expect(fail(RIDER, o, 'tired')).rejects.toMatchObject(msg('bad_reason'));
    expect(await status(o)).toBe('out');
  });
  it('only the assigned rider, only a rider', async () => {
    const o = await mkOrder();
    await expect(fail(RIDER2, o, 'refused')).rejects.toMatchObject(msg('not_your_order'));
    await expect(fail(CUST, o, 'refused')).rejects.toMatchObject(msg('not_allowed'));
    await expect(fail(OWNER, o, 'refused')).rejects.toMatchObject(msg('not_allowed'));
  });
  it('only an order that is out; an already returned one is a no-op (offline replay)', async () => {
    const billed = await mkOrder('billed');
    await expect(fail(RIDER, billed, 'refused')).rejects.toMatchObject(msg('invalid_transition'));
    const o = await mkOrder();
    await fail(RIDER, o, 'refused');
    expect(await fail(RIDER, o, 'refused')).toMatchObject({ status: 'returned' });
    expect((await db.query<{ n: number }>(`select count(*)::int n from order_events where order_id=$1 and status='returned'`, [o])).rows[0]!.n).toBe(1);
  });
});

describe('profile columns (0023)', () => {
  it('a customer can change their name and language only', async () => {
    await as(CUST, async () => { await db.query(`update profiles set name='Meena', lang='en' where id=$1`, [CUST]); });
    for (const col of ['blocked=false', 'cod_blocked=false', "role='owner'", "phone='+910000000000'", "notes='x'"]) {
      await as(CUST, async () => { await expect(db.query(`update profiles set ${col} where id=$1`, [CUST])).rejects.toMatchObject(msg('permission denied')); });
    }
  });
});

describe('rider_stop (0024)', () => {
  const stopOf = (sub: string, orderId: number) => as(sub, async () => (await db.query<{ r: { order: Record<string, unknown>; items: { name_en: string; qty: number; swapped: boolean }[] } }>(`select public.rider_stop($1) r`, [orderId])).rows[0]!.r);
  it('the assigned rider gets the address, pin, contact, amount and items', async () => {
    const o = await mkOrder('out');
    await db.query(`update addresses set landmark='Near temple', lat=11.2, lng=78.9 where id=(select address_id from orders where id=$1)`, [o]);
    await db.query(`update profiles set name='Lakshmi', phone='+919876500000' where id=$1`, [CUST]);
    const v = (await db.query<{ id: number }>(`select id from variants limit 1`)).rows[0]!.id;
    await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,2,10)`, [o, v]);
    const r = await stopOf(RIDER, o);
    expect(r.order).toMatchObject({ id: o, status: 'out', name: 'Lakshmi', phone: '+919876500000', village: 'V', landmark: 'Near temple', lat: 11.2, lng: 78.9, total: 500 });
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ qty: 2, swapped: false });
  });
  it('missing and unanswered lines are not in the crate; a swapped line is, flagged', async () => {
    const o = await mkOrder('out');
    const vs = (await db.query<{ id: number }>(`select id from variants order by id limit 3`)).rows.map((r) => r.id);
    await db.query(`insert into order_items (order_id, variant_id, qty, price, picked_qty, line_status, swap_id) values ($1,$2,1,10,1,'ok',null), ($1,$3,1,10,0,'missing',null), ($1,$4,2,10,0,'swapped',$2)`, [o, vs[0], vs[1], vs[2]]);
    const r = await stopOf(RIDER, o);
    expect(r.items.map((i) => [i.qty, i.swapped]).sort()).toEqual([[1, false], [2, true]]);
  });
  it("another rider, a customer or a missing order is refused", async () => {
    const o = await mkOrder('out');
    await expect(stopOf(RIDER2, o)).rejects.toMatchObject(msg('not_your_order'));
    await expect(stopOf(CUST, o)).rejects.toMatchObject(msg('not_allowed'));
    await expect(stopOf(RIDER, 999999)).rejects.toMatchObject(msg('no_such_order'));
  });
});
