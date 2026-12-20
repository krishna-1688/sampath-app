// M8.4 edit_order in PGlite (pgTAP twin pending Docker). Cancel itself is set_order_status (tested in M8.1).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const U1 = 'b1000000-0000-4000-8000-000000000001';
const U2 = 'b1000000-0000-4000-8000-000000000002';
const NOW = '2027-01-04T05:00:00Z';
let A1 = '', rice = '', oil = '', gone = '', big = '';

const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: 'customer' })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const place = async (items: unknown[]) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: U1 })]);
  return (await db.query<{ r: { order_id: number } }>(`select public._place_order_at($1,$2::jsonb,'call','cash',null,null,null,$3::timestamptz) r`, [A1, JSON.stringify(items), NOW])).rows[0]!.r.order_id;
};
const edit = (sub: string, oid: number, items: unknown[]) =>
  as(sub, async () => (await db.query<{ r: { total: number; fee: number } }>(`select public.edit_order($1,$2::jsonb) r`, [oid, JSON.stringify(items)])).rows[0]!.r);
const msg = (m: string) => ({ message: expect.stringContaining(m) });
const mk = async (name: string, price: number, over: Record<string, unknown> = {}) => {
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ($1,$1,true) returning id`, [name])).rows[0]!.id;
  return (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,available,max_qty) values ($1,'1',$2,$2,$3,$4) returning id`, [p, price, over.available ?? true, over.max ?? 10])).rows[0]!.id;
};
const lines = async (oid: number) => (await db.query<{ variant_id: string; qty: number; price: string }>(`select variant_id, qty, price from order_items where order_id=$1 order by price`, [oid])).rows;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[U1, '1'], [U2, '2']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, `+91944410000${ph}`]);
  A1 = (await db.query<{ id: string }>(`insert into addresses (user_id,label,zone) values ($1,'home','A') returning id`, [U1])).rows[0]!.id;
  await db.exec(`update zones set min_order=300, fee=10, free_above=500 where code='A'`);
  [rice, oil, gone, big] = [await mk('e-rice', 200), await mk('e-oil', 150), await mk('e-gone', 100, { available: false }), await mk('e-big', 1200, { max: 50 })] as [string, string, string, string];
  await db.exec('delete from slots');
  await db.query(`select public.make_slots(7, $1::timestamptz)`, [NOW]);
}, 120_000);

describe('edit_order', () => {
  it('replaces the lines and reprices the estimate from current prices, writing an event', async () => {
    const o = await place([{ variant_id: rice, qty: 2 }]);
    await db.query(`update variants set mrp = 210, price = 210 where id=$1`, [rice]); // price changed after the order was placed
    const r = await edit(U1, o, [{ variant_id: rice, qty: 2 }, { variant_id: oil, qty: 1 }]);
    expect(Number(r.total)).toBe(570); // 420 + 150, free delivery above 500
    expect((await lines(o)).map((l) => [Number(l.price), l.qty])).toEqual([[150, 1], [210, 2]]);
    expect(Number((await db.query<{ est_total: string }>(`select est_total from orders where id=$1`, [o])).rows[0]!.est_total)).toBe(570);
    expect((await db.query(`select 1 from order_events where order_id=$1 and reason='edited by customer'`, [o])).rows).toHaveLength(1);
    await db.query(`update variants set price = 200, mrp = 200 where id=$1`, [rice]);
  });
  it('the slot place count does not change', async () => {
    const o = await place([{ variant_id: rice, qty: 2 }]);
    const before = (await db.query<{ b: string }>(`select sum(booked) b from slots`)).rows[0]!.b;
    await edit(U1, o, [{ variant_id: rice, qty: 3 }]);
    expect((await db.query<{ b: string }>(`select sum(booked) b from slots`)).rows[0]!.b).toBe(before);
  });
  it('is refused once picking has started, or for a delivered or cancelled order', async () => {
    for (const status of ['picking', 'packed', 'billed', 'out', 'delivered', 'cancelled']) {
      const o = await place([{ variant_id: rice, qty: 2 }]);
      await db.query(`update orders set status=$2 where id=$1`, [o, status]);
      await expect(edit(U1, o, [{ variant_id: oil, qty: 2 }])).rejects.toMatchObject(msg('not_editable'));
    }
  });
  it("is refused for someone else's order", async () => {
    const o = await place([{ variant_id: rice, qty: 2 }]);
    await expect(edit(U2, o, [{ variant_id: rice, qty: 3 }])).rejects.toMatchObject(msg('no_such_order'));
  });
  it('keeps the same checks as placing: unavailable, max qty, minimum, empty, bad qty', async () => {
    const o = await place([{ variant_id: rice, qty: 2 }]);
    await expect(edit(U1, o, [{ variant_id: gone, qty: 1 }])).rejects.toMatchObject(msg('unavailable'));
    await expect(edit(U1, o, [{ variant_id: big, qty: 51 }])).rejects.toMatchObject(msg('max_qty'));
    await expect(edit(U1, o, [{ variant_id: oil, qty: 1 }])).rejects.toMatchObject(msg('below_min'));
    await expect(edit(U1, o, [])).rejects.toMatchObject(msg('empty_cart'));
    await expect(edit(U1, o, [{ variant_id: rice, qty: 0 }])).rejects.toMatchObject(msg('bad_qty'));
    expect((await lines(o))).toHaveLength(1); // nothing half-changed
  });
  it('merges duplicate lines and ignores prices sent by the phone', async () => {
    const o = await place([{ variant_id: rice, qty: 2 }]);
    await as(U1, () => db.query(`select public.edit_order($1,$2::jsonb)`, [o, JSON.stringify([{ variant_id: rice, qty: 1, price: 1 }, { variant_id: rice, qty: 1, price: 1 }])]));
    expect((await lines(o)).map((l) => [Number(l.price), l.qty])).toEqual([[200, 2]]);
  });
});
