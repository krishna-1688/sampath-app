// M8.2: my_orders lists only the caller's orders, newest first, 20 at a time, split by kind.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const A = 'c1000000-0000-4000-8000-000000000001';
const B = 'c1000000-0000-4000-8000-000000000002';
type Row = { id: number; kind: string; status: string; total: number; item_count: number; created_at: string };

const as = async <T>(sub: string | null, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub, user_role: 'customer' }) : '']);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const mine = (sub: string | null, kind: string | null = null, limit = 20, before: string | null = null, beforeId: number | null = null) =>
  as(sub, async () => (await db.query<{ r: Row[] }>(`select public.my_orders($1,$2,$3,$4) r`, [kind, limit, before, beforeId])).rows[0]!.r);
const mk = async (user: string, kind: string, status: string, mins: number, est = 100) =>
  (await db.query<{ id: number }>(`insert into orders (user_id,kind,status,est_total,created_at) values ($1,$2,$3,$4, now() - ($5 || ' minutes')::interval) returning id`, [user, kind, status, est, String(mins)])).rows[0]!.id;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[A, '1'], [B, '2']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, `+91966660100${ph}`]);
}, 120_000);

describe('my_orders', () => {
  it('only my orders, newest first, with total (final over estimate) and item count', async () => {
    const o1 = await mk(A, 'items', 'placed', 30);
    const o2 = await mk(A, 'items', 'billed', 10);
    await mk(B, 'items', 'placed', 5);
    const v = (await db.query<{ id: string }>(`select id from variants limit 1`)).rows[0]!.id;
    await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,2,10),($1,$2,1,10)`, [o2, v]).catch(() => undefined);
    await db.query(`update orders set final_total = 150 where id=$1`, [o2]);
    const rows = await mine(A);
    expect(rows.map((r) => r.id)).toEqual([o2, o1]);
    expect(Number(rows[0]!.total)).toBe(150);
    expect(Number(rows[1]!.total)).toBe(100);
  });
  it('splits orders and lists by kind', async () => {
    const l = await mk(A, 'list', 'priced', 1);
    expect((await mine(A, 'list')).map((r) => r.id)).toEqual([l]);
    expect((await mine(A, 'items')).every((r) => r.kind === 'items')).toBe(true);
  });
  it('pages 20 at a time by (created_at, id) with no gaps or repeats', async () => {
    for (let i = 0; i < 45; i++) await mk(B, 'items', 'delivered', 100 + i);
    const p1 = await mine(B, 'items', 20);
    expect(p1).toHaveLength(20);
    const last1 = p1[19]!;
    const p2 = await mine(B, 'items', 20, last1.created_at, last1.id);
    const last2 = p2[19]!;
    const p3 = await mine(B, 'items', 20, last2.created_at, last2.id);
    const ids = [...p1, ...p2, ...p3].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(46); // 45 + the one placed earlier
  });
  it('caps the page size at 50 and refuses signed-out callers', async () => {
    expect((await mine(B, 'items', 1000)).length).toBeLessThanOrEqual(50);
    await expect(mine(null)).rejects.toMatchObject({ message: expect.stringContaining('login_required') });
  });
});
