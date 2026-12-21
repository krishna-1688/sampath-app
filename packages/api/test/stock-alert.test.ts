// M5.4b: Notify me for a sold-out size (0046).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [A, B] = ['fb400000-0000-4000-8000-000000000001', 'fb400000-0000-4000-8000-000000000002'];
const as = async <T>(sub: string | null, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify(sub ? { sub, user_role: 'customer' } : {})]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
let V = '';
const ask = (u: string | null, v = V) => as(u, async () => (await db.query<{ r: boolean }>(`select public.request_stock_alert($1) r`, [v])).rows[0]!.r);
const rows = async () => (await db.query<{ user_id: string }>(`select user_id from stock_alerts where variant_id=$1`, [V])).rows.map((r) => r.user_id);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [A, B].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944469000${i}`]);
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en) values ('அ','A') returning id`)).rows[0]!.id;
  V = (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price) values ($1,'1',5,5) returning id`, [p])).rows[0]!.id;
}, 120_000);

describe('request_stock_alert', () => {
  it('stores one row for the signed-in customer and says it is new', async () => {
    expect(await ask(A)).toBe(true);
    expect(await rows()).toEqual([A]);
  });
  it('a second tap changes nothing and says it was already there', async () => {
    expect(await ask(A)).toBe(false);
    expect(await rows()).toEqual([A]);
  });
  it('another customer gets their own row', async () => {
    expect(await ask(B)).toBe(true);
    expect((await rows()).sort()).toEqual([A, B]);
  });
  it('signed out is refused, and an unknown size is refused', async () => {
    await expect(ask(null)).rejects.toThrow(/not_signed_in/);
    await expect(ask(A, 'fb400000-0000-4000-8000-0000000000aa')).rejects.toThrow(/no_such_size/);
  });
});
