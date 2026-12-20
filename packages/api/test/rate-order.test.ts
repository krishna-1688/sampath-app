// M8.7 rate_order in PGlite (pgTAP twin pending Docker).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const C1 = 'c3000000-0000-4000-8000-000000000001';
const C2 = 'c3000000-0000-4000-8000-000000000002';
const OWNER = 'c3000000-0000-4000-8000-000000000003';
const msg = (m: string) => ({ message: expect.stringContaining(m) });

const as = async <T>(sub: string, role: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: role })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const rate = (sub: string, oid: number, stars: number, tags: string[] = [], comment: string | null = null) =>
  as(sub, 'customer', () => db.query(`select public.rate_order($1,$2,$3::text[],$4)`, [oid, stars, tags, comment]));
const mk = async (user: string, status: string) => (await db.query<{ id: number }>(`insert into orders (user_id,status,est_total) values ($1,$2,100) returning id`, [user, status])).rows[0]!.id;
const row = async (oid: number) => (await db.query<{ stars: number; tags: string[]; comment: string | null }>(`select stars, tags, comment from ratings where order_id=$1`, [oid])).rows[0];

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[C1, '1'], [C2, '2'], [OWNER, '3']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, `+91966660300${ph}`]);
  await db.query(`update profiles set role='owner' where id=$1`, [OWNER]);
}, 120_000);

describe('rate_order', () => {
  it('stores stars, tags and comment for my delivered order', async () => {
    const o = await mk(C1, 'delivered');
    await rate(C1, o, 4, ['on_time', 'well_packed'], 'Good service');
    expect(await row(o)).toEqual({ stars: 4, tags: ['on_time', 'well_packed'], comment: 'Good service' });
  });
  it('a second call updates the same rating instead of adding another', async () => {
    const o = await mk(C1, 'delivered');
    await rate(C1, o, 3);
    await rate(C1, o, 5, ['fair_prices']);
    expect((await db.query(`select 1 from ratings where order_id=$1`, [o])).rows).toHaveLength(1);
    expect(await row(o)).toMatchObject({ stars: 5, tags: ['fair_prices'] });
  });
  it('only my own order, and only once delivered', async () => {
    const mine = await mk(C1, 'delivered');
    await expect(rate(C2, mine, 5)).rejects.toMatchObject(msg('no_such_order'));
    for (const s of ['placed', 'picking', 'out', 'cancelled', 'returned']) await expect(rate(C1, await mk(C1, s), 5)).rejects.toMatchObject(msg('not_delivered'));
  });
  it('stars 1 to 5 only', async () => {
    const o = await mk(C1, 'delivered');
    for (const s of [0, 6, -1]) await expect(rate(C1, o, s)).rejects.toMatchObject(msg('bad_stars'));
  });
  it('comment up to 500 characters', async () => {
    const o = await mk(C1, 'delivered');
    await rate(C1, o, 4, [], 'a'.repeat(500));
    await expect(rate(C1, o, 4, [], 'a'.repeat(501))).rejects.toMatchObject(msg('comment_too_long'));
  });
  it('only the known quick tags are accepted', async () => {
    const o = await mk(C1, 'delivered');
    await expect(rate(C1, o, 4, ['on_time', 'rude_tag'])).rejects.toMatchObject(msg('bad_tag'));
    await rate(C1, o, 4, ['on_time', 'well_packed', 'fresh_vegetables', 'polite_rider', 'fair_prices', 'swap_fine']);
  });
  it('an empty comment is stored as null; signed out is refused', async () => {
    const o = await mk(C1, 'delivered');
    await rate(C1, o, 4, [], '   ');
    expect((await row(o))!.comment).toBeNull();
    await db.query(`select set_config('request.jwt.claims','',false)`);
    await db.exec('set role authenticated');
    await expect(db.query(`select public.rate_order($1,4,'{}',null)`, [o])).rejects.toMatchObject(msg('login_required'));
    await db.exec('reset role');
  });
  it('apps cannot write ratings directly', async () => {
    const o = await mk(C1, 'delivered');
    await as(C1, 'customer', async () => {
      await expect(db.query(`insert into ratings (order_id,user_id,stars) values ($1,$2,5)`, [o, C1])).rejects.toMatchObject({ code: '42501' });
    });
  });
  it('the owner can read ratings', async () => {
    const o = await mk(C1, 'delivered');
    await rate(C1, o, 2, [], 'Late');
    const r = await as(OWNER, 'owner', async () => (await db.query<{ stars: number }>(`select stars from ratings where order_id=$1`, [o])).rows);
    expect(r[0]!.stars).toBe(2);
  });
});
