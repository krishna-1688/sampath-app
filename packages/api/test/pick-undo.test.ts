// M10.2 record_pick undo (0029): a line goes back to untouched and its stock returns. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f6000000-0000-4000-8000-00000000000${n}`;
const [CUST, PICKER] = [1, 2].map(id) as [string, string];
let order = 0; let v1 = ''; let v2 = '';
const as = async <T>(fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: PICKER, user_role: 'picker' })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const pick = (lines: unknown[]) => as(async () => db.query(`select public.record_pick($1, $2::jsonb)`, [order, JSON.stringify(lines)]));
const line = async (v: string) => (await db.query<{ picked_qty: number | null; line_status: string; swap_id: string | null }>(`select picked_qty, line_status, swap_id from order_items where order_id=$1 and variant_id=$2`, [order, v])).rows[0]!;
const stock = async (v: string) => Number((await db.query<{ stock: number }>(`select stock from variants where id=$1`, [v])).rows[0]!.stock);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, PICKER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198886${u.slice(-4)}`]);
  await db.query(`update profiles set role='picker' where id=$1`, [PICKER]);
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',1,'A') returning id`, [CUST])).rows[0]!.id;
  order = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,slot_day,slot_part,missing_rule) values ($1,$2,'picking',100,'2027-01-06','evening','replace') returning id`, [CUST, a])).rows[0]!.id;
  const vs = (await db.query<{ id: string }>(`select id from variants order by id limit 2`)).rows;
  await db.query(`update variants set stock = 50 where id = any($1::uuid[])`, [vs.map((r) => r.id)]);
  v1 = vs[0]!.id; v2 = vs[1]!.id;
  for (const v of [v1, v2]) await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,3,10)`, [order, v]);
}, 120_000);

describe('record_pick undo', () => {
  it('a picked line goes back to untouched and its stock returns', async () => {
    const before = await stock(v1);
    await pick([{ variant_id: v1, picked_qty: 3 }]);
    expect(await stock(v1)).toBe(before - 3);
    await pick([{ variant_id: v1, undo: true }]);
    expect(await line(v1)).toMatchObject({ picked_qty: null, line_status: 'ok', swap_id: null });
    expect(await stock(v1)).toBe(before);
  });
  it('an out-of-stock swapped line goes back to untouched and the swapped-in item\'s stock returns', async () => {
    const before = await stock(v1);
    await pick([{ variant_id: v2, out_of_stock: true, swap_id: v1 }]);
    expect(await stock(v1)).toBe(before - 3);
    await pick([{ variant_id: v2, undo: true }]);
    expect(await line(v2)).toMatchObject({ picked_qty: null, line_status: 'ok', swap_id: null });
    expect(await stock(v1)).toBe(before);
  });
  it('undo of an untouched line changes nothing and moves no stock', async () => {
    const before = await stock(v2);
    await pick([{ variant_id: v2, undo: true }]);
    expect(await stock(v2)).toBe(before);
    expect(await line(v2)).toMatchObject({ picked_qty: null, line_status: 'ok' });
  });
  it('undo records its compensating moves, nothing is deleted', async () => {
    const n = Number((await db.query<{ n: number }>(`select count(*)::int n from stock_moves where order_id=$1`, [order])).rows[0]!.n);
    expect(n).toBeGreaterThan(0);
    const undone = Number((await db.query<{ n: number }>(`select count(*)::int n from stock_moves where order_id=$1 and note like 'undo%'`, [order])).rows[0]!.n);
    expect(undone).toBeGreaterThan(0);
  });
});
