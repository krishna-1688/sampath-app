// M4.5: product photo rows (0044).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [OWNER, PICKER] = ['fb300000-0000-4000-8000-000000000001', 'fb300000-0000-4000-8000-000000000002'];
const ROLE: Record<string, string> = { [OWNER]: 'owner', [PICKER]: 'picker' };
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(code));
let P = '', V = '';
const imgs = async () => (await db.query<{ id: number; kind: string; url: string; sort: number; variant_id: string | null }>(`select id, kind, url, sort, variant_id from product_images where product_id=$1 order by sort, id`, [P])).rows;
const add = (by: string, thumb: string, detail: string, variant: string | null = null) => as(by, async () => (await db.query<{ r: number[] }>(`select public.add_product_images($1,$2,$3,$4) r`, [P, variant, thumb, detail])).rows[0]!.r);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [OWNER, PICKER].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944468000${i}`]);
  for (const u of [OWNER, PICKER]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
  P = (await db.query<{ id: string }>(`insert into products (name_ta,name_en) values ('அ','A') returning id`)).rows[0]!.id;
  V = (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price) values ($1,'1',5,5) returning id`, [P])).rows[0]!.id;
}, 120_000);

describe('product images (0044)', () => {
  it('adds a thumb and a detail row together, at the end', async () => {
    await add(OWNER, 'https://i/t1.webp', 'https://i/d1.webp');
    await add(OWNER, 'https://i/t2.webp', 'https://i/d2.webp', V);
    const r = await imgs();
    expect(r.map((x) => [x.kind, x.url])).toEqual([['thumb', 'https://i/t1.webp'], ['detail', 'https://i/d1.webp'], ['thumb', 'https://i/t2.webp'], ['detail', 'https://i/d2.webp']]);
    expect(r[2]!.variant_id).toBe(V);
    expect(r[2]!.sort).toBeGreaterThan(r[0]!.sort);
  });
  it('refuses an empty address, a wrong size id, or a non-owner', async () => {
    await fails(add(OWNER, '', 'x'), 'bad_url');
    await fails(add(OWNER, 'a', 'b', 'fb300000-0000-4000-8000-0000000000aa'), 'no_such_size');
    await fails(add(PICKER, 'a', 'b'), 'not_allowed');
  });
  it('reorders a photo pair: the listed pair numbers become the sort order', async () => {
    const first = (await imgs())[0]!.id, third = (await imgs())[2]!.id;
    await as(OWNER, () => db.query(`select public.reorder_product_images($1, $2::bigint[])`, [P, [third, first]]));
    const r = await imgs();
    expect(r[0]!.url).toBe('https://i/t2.webp');
  });
  it('deleting a photo removes both of its rows (thumb and detail)', async () => {
    const id = (await imgs())[0]!.id;
    const n = (await as(OWNER, async () => (await db.query<{ r: number }>(`select public.delete_product_image($1) r`, [id])).rows[0]!.r));
    expect(n).toBe(2);
    expect((await imgs())).toHaveLength(2);
    await fails(as(PICKER, () => db.query(`select public.delete_product_image($1)`, [id])), 'not_allowed');
  });
});
