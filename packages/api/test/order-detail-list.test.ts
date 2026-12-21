// M11.5: the customer's order detail for a priced list shows the shop's total, bill number, item count and note (0037).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `fc000000-0000-4000-8000-00000000000${n}`;
const [CUST, OTHER, BILLER, OWNER] = [1, 2, 3, 4].map(id) as [string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [OTHER]: 'customer', [BILLER]: 'billing', [OWNER]: 'owner' };
let ADDR = '';
const claims = (sub: string) => db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
const as = async <T>(sub: string, fn: () => Promise<T>) => { await claims(sub); await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); } };
type Detail = { order: Record<string, unknown>; items: unknown[]; events: unknown[] };
const detail = (by: string, o: number) => as(by, async () => (await db.query<{ d: Detail }>(`select public.order_detail($1) d`, [o])).rows[0]!.d);

let oid = 0;
beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, OTHER, BILLER, OWNER]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944461${u.slice(-4)}`]);
  for (const u of [CUST, OTHER, BILLER, OWNER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  ADDR = (await db.query<{ id: string }>(`insert into addresses (user_id,label,village,zone) values ($1,'home','Pudhur','A') returning id`, [CUST])).rows[0]!.id;
  await db.exec(`update zones set min_order=300, fee=40, free_above=1500 where code='A'`);
  await db.exec('delete from slots');
  await db.query(`select public.make_slots(7, '2027-01-04T05:00:00Z')`);
  await claims(CUST);
  oid = (await db.query<{ r: { order_id: number } }>(`select public._submit_list_order_at($1,$2::text[],'monthly','call','cash',false,null,null,'k1','2027-01-04T05:29:59Z'::timestamptz) r`, [ADDR, [`${CUST}/d1/1.jpg`]])).rows[0]!.r.order_id;
}, 120_000);

describe('order_detail for list orders (0037)', () => {
  it('before pricing there is no bill, note or item count', async () => {
    const d = await detail(CUST, oid);
    expect(d.order).toMatchObject({ kind: 'list', status: 'list_received', bill_no: null, shop_note: null, item_count: null });
  });
  it('after pricing it shows the bill number, total, item count and the shop note', async () => {
    await as(BILLER, () => db.query(`select public.price_list_order($1,'SB-77',800,18,'no fresh paneer today',false)`, [oid]));
    const d = await detail(CUST, oid);
    expect(d.order).toMatchObject({ status: 'priced', bill_no: 'SB-77', shop_note: 'no fresh paneer today', item_count: 18 });
    expect(Number(d.order.total)).toBe(800);
  });
  it('another customer cannot read it', async () => {
    await expect(detail(OTHER, oid)).rejects.toSatisfy((e: { message: string }) => e.message.includes('no_such_order'));
  });
});
