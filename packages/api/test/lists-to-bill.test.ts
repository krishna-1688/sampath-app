// M11.4 lists_to_bill (0036). PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `fc000000-0000-4000-8000-00000000000${n}`;
const [CUST, BILLER, PICKER, OWNER, RIDER] = [1, 2, 3, 4, 5].map(id) as string[] as [string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [BILLER]: 'billing', [PICKER]: 'picker', [OWNER]: 'owner', [RIDER]: 'rider' };
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
type L = { order_id: number; created_at: string; customer_name: string; customer_phone: string; customer_notes: string | null; village: string; note: string | null; first_order: boolean; photos: string[]; slot_day: string; slot_part: string; trust_limit: number | null };
const queue = (sub: string) => as(sub, async () => (await db.query<{ r: L[] }>(`select public.lists_to_bill() r`)).rows[0]!.r);
let a = '', o1 = 0, o2 = 0, o3 = 0;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, BILLER, PICKER, OWNER, RIDER]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944470${u.slice(-4)}`]);
  for (const u of [CUST, BILLER, PICKER, OWNER, RIDER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  await db.query(`update profiles set notes='Do not call' where id=$1`, [CUST]);
  a = (await db.query<{ id: string }>(`insert into addresses (user_id,village,zone) values ($1,'Pudhur','A') returning id`, [CUST])).rows[0]!.id;
  const mk = async (status: string, at: string, note: string) => {
    const o = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,kind,status,slot_day,slot_part,list_note,created_at) values ($1,$2,'list',$3,'2027-01-05','morning',$4,$5) returning id`, [CUST, a, status, note, at])).rows[0]!.id;
    await db.query(`insert into list_photos (order_id,user_id,path) values ($1,$2,$3),($1,$2,$4)`, [o, CUST, `${CUST}/d/${o}-2.jpg`, `${CUST}/d/${o}-1.jpg`]);
    return o;
  };
  o2 = await mk('list_received', '2027-01-04T06:00:00Z', 'second');
  o1 = await mk('list_received', '2027-01-04T05:00:00Z', 'first');
  o3 = await mk('priced', '2027-01-04T04:00:00Z', 'already priced');
}, 120_000);

describe('lists_to_bill', () => {
  it('lists waiting lists oldest first and leaves out priced ones', async () => {
    const r = await queue(BILLER);
    expect(r.map((x) => x.order_id)).toEqual([o1, o2]);
    expect(r.map((x) => x.order_id)).not.toContain(o3);
  });
  it('gives the customer, note, village, slot and photo paths in page order', async () => {
    const [x] = await queue(OWNER);
    expect(x).toMatchObject({ order_id: o1, customer_name: 'N1', customer_notes: 'Do not call', village: 'Pudhur', note: 'first', slot_day: '2027-01-05', slot_part: 'morning', trust_limit: null });
    expect(x!.photos).toEqual([`${CUST}/d/${o1}-1.jpg`, `${CUST}/d/${o1}-2.jpg`]);
    expect(x!.first_order).toBe(false); // this customer has other orders
  });
  it('flags a customer whose only order is this list as a first order', async () => {
    const NEW = id(6);
    await db.query(`insert into auth.users (id, phone) values ($1,'+919444700099')`, [NEW]);
    const ad = (await db.query<{ id: string }>(`insert into addresses (user_id,village,zone) values ($1,'V','A') returning id`, [NEW])).rows[0]!.id;
    const o = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,kind,status,created_at) values ($1,$2,'list','list_received','2027-01-04T07:00:00Z') returning id`, [NEW, ad])).rows[0]!.id;
    const r = await queue(BILLER);
    expect(r.find((x) => x.order_id === o)?.first_order).toBe(true);
  });
  it('billing, owner and picker may look; customers and riders may not', async () => {
    for (const u of [BILLER, OWNER, PICKER]) expect(Array.isArray(await queue(u))).toBe(true);
    for (const u of [CUST, RIDER]) await expect(queue(u)).rejects.toMatchObject({ message: expect.stringContaining('not_allowed') });
  });
});
