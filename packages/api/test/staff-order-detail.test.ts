// M9.2 staff_order_detail (0032). PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f9000000-0000-4000-8000-00000000000${n}`;
const [CUST, BILLER, PICKER, OWNER, RIDER] = [1, 2, 3, 4, 5].map(id) as string[] as [string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [BILLER]: 'billing', [PICKER]: 'picker', [OWNER]: 'owner', [RIDER]: 'rider' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
type D = { order: Record<string, unknown>; customer: Record<string, unknown>; address: Record<string, unknown>; items: unknown[]; events: { status: string; by_name: string | null }[]; photos: { path: string }[] };
const detail = (sub: string, o: number) => as(sub, async () => (await db.query<{ r: D }>(`select public.staff_order_detail($1) r`, [o])).rows[0]!.r);
let order = 0;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, BILLER, PICKER, OWNER, RIDER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198889${u.slice(-4)}`]);
  for (const u of [CUST, BILLER, PICKER, OWNER, RIDER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  await db.query(`update profiles set notes='Do not call, message' where id=$1`, [CUST]);
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, landmark, lat, lng, km, zone, alt_phone) values ($1,'Pudhur','Near temple',11.2,78.9,3.5,'A','+919000000009') returning id`, [CUST])).rows[0]!.id;
  order = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,final_total,bill_no,paid_upi,paid_cash,slot_day,slot_part,missing_rule,pay_mode,note,source) values ($1,$2,'billed',100,110,'SD-9',50,0,'2027-01-06','evening','call','cod','Gate code 4','phone') returning id`, [CUST, a])).rows[0]!.id;
  const v = (await db.query<{ id: string }>(`select id from variants limit 1`)).rows[0]!.id;
  await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,2,10)`, [order, v]);
  await db.query(`insert into order_events (order_id, status, by_user) values ($1,'placed',$2),($1,'packed',$3),($1,'billed',$4)`, [order, CUST, PICKER, BILLER]);
  await db.query(`insert into list_photos (order_id, user_id, path) values ($1,$2,'lists/a.jpg')`, [order, CUST]);
  await db.query(`update orders set rider_id=$2 where id=$1`, [order, RIDER]);
}, 120_000);

describe('staff_order_detail', () => {
  it('gives the order with bill, payments, source, note and rider', async () => {
    const r = await detail(OWNER, order);
    expect(r.order).toMatchObject({ id: order, status: 'billed', bill_no: 'SD-9', paid_upi: 50, final_total: 110, source: 'phone', missing_rule: 'call', pay_mode: 'cod', note: 'Gate code 4', rider_name: 'N5' });
  });
  it('gives the customer with phone and notes, and the address with pin', async () => {
    const r = await detail(BILLER, order);
    expect(r.customer).toMatchObject({ name: 'N1', notes: 'Do not call, message' });
    expect(r.address).toMatchObject({ village: 'Pudhur', landmark: 'Near temple', lat: 11.2, lng: 78.9, alt_phone: '+919000000009' });
  });
  it('history shows who did each step', async () => {
    const r = await detail(OWNER, order);
    expect(r.events.map((e) => [e.status, e.by_name])).toEqual([['placed', 'N1'], ['packed', 'N3'], ['billed', 'N2']]);
  });
  it('lists items and list photos', async () => {
    const r = await detail(PICKER, order);
    expect(r.items).toHaveLength(1);
    expect(r.photos.map((p) => p.path)).toEqual(['lists/a.jpg']);
  });
  it('staff only; an unknown order is refused', async () => {
    for (const u of [CUST, RIDER]) await expect(detail(u, order)).rejects.toMatchObject(msg('not_allowed'));
    await expect(detail(OWNER, 999999)).rejects.toMatchObject(msg('no_such_order'));
  });
});
