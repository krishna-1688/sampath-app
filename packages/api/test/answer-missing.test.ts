// M10.3 answer_missing_item (0031): the customer answers while the picker waits (OQ-15 default: no timeout, the customer's tap overrides the rule). PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f8000000-0000-4000-8000-00000000000${n}`;
const [CUST, OTHER, PICKER, RIDER] = [1, 2, 3, 4].map(id) as string[] as [string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [OTHER]: 'customer', [PICKER]: 'picker', [RIDER]: 'rider' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
let vs: string[] = [];
const mkOrder = async (status = 'picking') => {
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',1,'A') returning id`, [CUST])).rows[0]!.id;
  const o = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,slot_day,slot_part,missing_rule) values ($1,$2,$3,50,'2027-01-06','evening','call') returning id`, [CUST, a, status])).rows[0]!.id;
  await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,2,10)`, [o, vs[0]]);
  return o;
};
const oos = (o: number, swap?: string) => as(PICKER, async () => db.query(`select public.record_pick($1, $2::jsonb)`, [o, JSON.stringify([{ variant_id: vs[0], out_of_stock: true, ...(swap ? { swap_id: swap } : {}) }])]));
const answer = (sub: string, o: number, choice: string) => as(sub, async () => (await db.query<{ r: { status: string } }>(`select public.answer_missing_item($1, $2, $3) r`, [o, vs[0], choice])).rows[0]!.r);
const line = async (o: number) => (await db.query<{ line_status: string; picked_qty: number | null; swap_id: string | null }>(`select line_status, picked_qty, swap_id from order_items where order_id=$1 and variant_id=$2`, [o, vs[0]])).rows[0]!;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, OTHER, PICKER, RIDER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198888${u.slice(-4)}`]);
  for (const u of [CUST, OTHER, PICKER, RIDER]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
  vs = (await db.query<{ id: string }>(`select id from variants order by id limit 3`)).rows.map((r) => r.id);
  await db.query(`update variants set stock = 50 where id = any($1::uuid[])`, [vs]);
}, 120_000);

describe('answer_missing_item', () => {
  it('the picker marking a line out under the "call me" rule leaves it waiting', async () => {
    const o = await mkOrder(); await oos(o);
    expect((await line(o)).line_status).toBe('waiting_customer');
  });
  it('"remove" removes the line', async () => {
    const o = await mkOrder(); await oos(o);
    expect(await answer(CUST, o, 'remove')).toMatchObject({ status: 'removed' });
    expect(await line(o)).toMatchObject({ line_status: 'missing', picked_qty: 0 });
  });
  it('"similar" sends the line back to the picker, who must then choose a swap', async () => {
    const o = await mkOrder(); await oos(o);
    expect(await answer(CUST, o, 'similar')).toMatchObject({ status: 'swap_wanted' });
    expect(await line(o)).toMatchObject({ line_status: 'swap_wanted', picked_qty: null });
    await expect(oos(o)).rejects.toMatchObject(msg('swap_required'));
    await oos(o, vs[1]);
    expect(await line(o)).toMatchObject({ line_status: 'swapped', swap_id: vs[1] });
  });
  it('an answer after the line was already resolved changes nothing', async () => {
    const o = await mkOrder(); await oos(o);
    await answer(CUST, o, 'remove');
    expect(await answer(CUST, o, 'similar')).toMatchObject({ status: 'already_resolved' });
    expect((await line(o)).line_status).toBe('missing');
  });
  it('a line the picker never marked out is not waiting, so it is already resolved', async () => {
    const o = await mkOrder();
    expect(await answer(CUST, o, 'remove')).toMatchObject({ status: 'already_resolved' });
    expect((await line(o)).line_status).toBe('ok');
  });
  it('only the customer who owns the order can answer', async () => {
    const o = await mkOrder(); await oos(o);
    await expect(answer(OTHER, o, 'remove')).rejects.toMatchObject(msg('not_allowed'));
    await expect(answer(RIDER, o, 'remove')).rejects.toMatchObject(msg('not_allowed'));
    expect((await line(o)).line_status).toBe('waiting_customer');
  });
  it('only while picking, and only a known choice', async () => {
    const o = await mkOrder(); await oos(o);
    await expect(answer(CUST, o, 'maybe')).rejects.toMatchObject(msg('bad_choice'));
    await db.query(`update orders set status = 'packed' where id=$1`, [o]);
    await expect(answer(CUST, o, 'remove')).rejects.toMatchObject(msg('not_picking'));
  });
  it('an unknown order is refused', async () => {
    await expect(answer(CUST, 999999, 'remove')).rejects.toMatchObject(msg('no_such_order'));
  });
  it('undo by the picker clears a swap_wanted line back to untouched', async () => {
    const o = await mkOrder(); await oos(o); await answer(CUST, o, 'similar');
    await as(PICKER, async () => db.query(`select public.record_pick($1, $2::jsonb)`, [o, JSON.stringify([{ variant_id: vs[0], undo: true }])]));
    expect(await line(o)).toMatchObject({ line_status: 'ok', picked_qty: null });
  });
});
