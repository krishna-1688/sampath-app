// Security audit (22 Dec): the public catalogue RPCs took any page size, so anyone with the anon key could ask
// for 100000 rows and make the server rank the whole shop on every call. Pages are now 1–50 rows, offsets ≥ 0.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const count = (j: unknown): number => (Array.isArray(j) ? j.length : ((j as { items?: unknown[] }).items ?? []).length);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.exec(await readFile(SQL_DIR + 'demo/seed_demo.sql', 'utf8'));
  await db.exec(`set role anon`);
}, 300_000);

describe('page sizes are capped (anon caller)', () => {
  it('search_products returns at most 50 results however many are asked for', async () => {
    const r = (await db.query<{ r: unknown }>(`select public.search_products('rice', 100000, 0) r`)).rows[0]!.r;
    expect(count(r)).toBeGreaterThan(0);
    expect(count(r)).toBeLessThanOrEqual(50);
  });
  it('category_listing returns at most 50 rows', async () => {
    const r = (await db.query<{ r: unknown }>(`select public.category_listing(2, 'popular', 100000, 0) r`)).rows[0]!.r;
    expect(count(r)).toBeLessThanOrEqual(50);
  });
  it('a negative offset or limit is treated as the first page, not an error', async () => {
    await expect(db.query(`select public.search_products('rice', 20, -5)`)).resolves.toBeDefined();
    await expect(db.query(`select public.category_listing(2, 'popular', -1, -1)`)).resolves.toBeDefined();
  });
  it('a very long search text is cut to 100 characters before it is logged', async () => {
    await db.exec('reset role');
    await db.exec('delete from search_log');
    await db.exec('set role anon');
    await db.query(`select public.search_products($1)`, ['rice '.repeat(2000)]);
    await db.exec('reset role');
    const len = (await db.query<{ n: number }>(`select max(length(q))::int n from search_log`)).rows[0]!.n;
    await db.exec('set role anon');
    expect(len).toBeLessThanOrEqual(100);
  });
  it('similar and bought-together lists are capped too', async () => {
    const pid = (await db.query<{ id: string }>(`select product_id id from variants where sku like 'DEMO-%' limit 1`)).rows[0]!.id;
    expect(count((await db.query<{ r: unknown }>(`select public.similar_products($1, 100000) r`, [pid])).rows[0]!.r)).toBeLessThanOrEqual(50);
    expect(count((await db.query<{ r: unknown }>(`select public.bought_together($1, 100000) r`, [pid])).rows[0]!.r)).toBeLessThanOrEqual(50);
  });
});

describe('typing suggestions', () => {
  it('a 10 000-character text answers quickly', async () => {
    const t0 = performance.now();
    await db.query(`select public.search_suggest($1)`, ['rice '.repeat(2000)]);
    expect(performance.now() - t0).toBeLessThan(3000);
  });
});
