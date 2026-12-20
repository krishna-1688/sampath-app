// M10.2 pick_order (0028): the picking screen's data, with similar items to swap in. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f5000000-0000-4000-8000-00000000000${n}`;
const [CUST, PICKER, OWNER, BILLER, RIDER] = [1, 2, 3, 4, 5].map(id) as string[] as [string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [PICKER]: 'picker', [OWNER]: 'owner', [BILLER]: 'billing', [RIDER]: 'rider' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });
type Pick = { order: Record<string, unknown>; lines: { variant_id: string; shelf: string | null; qty: number; picked_qty: number | null; line_status: string; name_en: string; alternatives: { variant_id: string }[] }[] };
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
let order = 0;
let variants: string[] = [];

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, PICKER, OWNER, BILLER, RIDER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198885${u.slice(-4)}`]);
  for (const u of [CUST, PICKER, OWNER, BILLER, RIDER]) await db.query(`update profiles set role=$2, name=$3, notes=$4 where id=$1`, [u, ROLE[u], `P${u.slice(-1)}`, u === CUST ? 'Small onions only' : null]);
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'Pudhur',1,'A') returning id`, [CUST])).rows[0]!.id;
  order = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,slot_day,slot_part,missing_rule,pay_mode,note) values ($1,$2,'picking',500,'2027-01-06','evening','replace','upi','Leave at gate') returning id`, [CUST, a])).rows[0]!.id;
  variants = (await db.query<{ id: string }>(`select v.id from variants v join products p on p.id=v.product_id where p.category_id is not null order by v.id limit 3`)).rows.map((r) => r.id);
  await db.query(`update products set shelf = 'B3' where id = (select product_id from variants where id=$1)`, [variants[1]]);
  await db.query(`update products set shelf = 'A2' where id = (select product_id from variants where id=$1)`, [variants[0]]);
  for (const v of variants) await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,2,10)`, [order, v]);
}, 120_000);

const pick = (sub: string, o = order) => as(sub, async () => (await db.query<{ r: Pick }>(`select public.pick_order($1) r`, [o])).rows[0]!.r);

describe('pick_order', () => {
  it('gives the order panel: customer, missing rule, pay mode, notes and slot', async () => {
    const r = await pick(PICKER);
    expect(r.order).toMatchObject({ id: order, status: 'picking', customer_name: 'P1', village: 'Pudhur', missing_rule: 'replace', pay_mode: 'upi', note: 'Leave at gate', customer_notes: 'Small onions only', slot_part: 'evening' });
  });
  it('lists every line with names, shelf and quantities', async () => {
    const r = await pick(OWNER);
    expect(r.lines).toHaveLength(3);
    const l = r.lines.find((x) => x.variant_id === variants[0])!;
    expect(l).toMatchObject({ shelf: 'A2', qty: 2, picked_qty: null, line_status: 'ok' });
    expect(typeof l.name_en).toBe('string');
    expect(Array.isArray(l.alternatives)).toBe(true);
  });
  it('alternatives never include the line itself', async () => {
    const r = await pick(PICKER);
    for (const l of r.lines) expect(l.alternatives.some((a) => a.variant_id === l.variant_id)).toBe(false);
  });
  it('only picker and owner', async () => {
    for (const u of [BILLER, RIDER, CUST]) await expect(pick(u)).rejects.toMatchObject(msg('not_allowed'));
  });
  it('an unknown order is refused', async () => {
    await expect(pick(PICKER, 999999)).rejects.toMatchObject(msg('no_such_order'));
  });
});
