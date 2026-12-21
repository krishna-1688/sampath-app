// M11.6: my saved monthly lists (0039). save_monthly_list is from 0034.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [U1, U2] = ['fe000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-000000000002'];
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: 'customer' })]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
type Saved = { id: string; name: string; paths: string[]; note: string | null; remind_day: number | null };
const mine = (u: string) => as(u, async () => (await db.query<{ r: Saved[] }>(`select public.my_saved_lists() r`)).rows[0]!.r);
const save = (u: string, name: string, paths: string[], note: string | null, day: number | null) =>
  as(u, async () => (await db.query<{ r: string }>(`select public.save_monthly_list($1,$2::text[],$3,$4) r`, [name, paths, note, day])).rows[0]!.r);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [U1, U2].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944463000${i}`]);
}, 120_000);

describe('my_saved_lists / delete_saved_list (0039)', () => {
  it('returns my lists with paths, note and reminder day, newest first, and nobody else\'s', async () => {
    await save(U1, 'January', [`${U1}/saved/a/1.jpg`], 'rice', 1);
    const second = await save(U1, 'February', [`${U1}/saved/b/1.jpg`, `${U1}/saved/b/2.jpg`], null, null);
    await save(U2, 'Other', [`${U2}/saved/z/1.jpg`], null, 5);
    const l = await mine(U1);
    expect(l.map((x) => x.name)).toEqual(['February', 'January']);
    expect(l[0]).toMatchObject({ id: second, paths: [`${U1}/saved/b/1.jpg`, `${U1}/saved/b/2.jpg`], note: null, remind_day: null });
    expect(l[1]).toMatchObject({ note: 'rice', remind_day: 1 });
  });
  it('a customer can delete their own list, not another\'s', async () => {
    const id = (await mine(U2))[0]!.id;
    await as(U1, async () => { expect((await db.query<{ r: boolean }>(`select public.delete_saved_list($1) r`, [id])).rows[0]!.r).toBe(false); });
    expect(await mine(U2)).toHaveLength(1);
    await as(U2, async () => { expect((await db.query<{ r: boolean }>(`select public.delete_saved_list($1) r`, [id])).rows[0]!.r).toBe(true); });
    expect(await mine(U2)).toHaveLength(0);
  });
  it('changes the reminder day, 1 to 28 or none', async () => {
    const id = (await mine(U1))[0]!.id;
    await as(U1, () => db.query(`select public.set_list_reminder($1, 15)`, [id]));
    expect((await mine(U1))[0]!.remind_day).toBe(15);
    await as(U1, () => db.query(`select public.set_list_reminder($1, null)`, [id]));
    expect((await mine(U1))[0]!.remind_day).toBeNull();
    await expect(as(U1, () => db.query(`select public.set_list_reminder($1, 29)`, [id]))).rejects.toSatisfy((e: { message: string }) => e.message.includes('bad_day'));
  });
  it('needs a login', async () => {
    await db.query(`select set_config('request.jwt.claims', '{}', false)`);
    await db.exec('set role authenticated');
    await expect(db.query(`select public.my_saved_lists()`)).rejects.toSatisfy((e: { message: string }) => e.message.includes('login_required'));
    await db.exec('reset role');
  });
});
