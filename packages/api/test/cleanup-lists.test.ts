// M11.7: old list photos are removed from storage, and their rows only after the files are gone (0038 + cleanup-lists core).
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';
import { runCleanup } from '../../../supabase/functions/cleanup-lists/core';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const U = 'fd000000-0000-4000-8000-000000000001';
let A = 0, B = 0, C = 0;
const photo = async (order: number, path: string, due: string | null) => (await db.query<{ id: string }>(`insert into list_photos (order_id, user_id, path, delete_after) values ($1,$2,$3,$4) returning id`, [order, U, path, due])).rows[0]!.id;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.query(`insert into auth.users (id, phone) values ($1,'+919444620001')`, [U]);
  const mk = async () => (await db.query<{ id: number }>(`insert into orders (user_id, kind, status) values ($1,'list','delivered') returning id`, [U])).rows[0]!.id;
  [A, B, C] = [await mk(), await mk(), await mk()] as [number, number, number];
}, 120_000);

describe('lists_due_for_cleanup / lists_cleanup_done (0038)', () => {
  it('lists only photos whose delete_after is before today (IST)', async () => {
    await photo(A, 'u/a/1.jpg', '2027-03-01');
    await photo(A, 'u/a/2.jpg', '2027-03-04');   // today: not yet
    await photo(B, 'u/b/1.jpg', '2027-03-10');   // future
    await photo(C, 'u/c/1.jpg', null);           // not delivered yet
    const r = await db.query<{ path: string }>(`select path from public.lists_due_for_cleanup('2027-03-04') order by path`);
    expect(r.rows.map((x) => x.path)).toEqual(['u/a/1.jpg']);
  });
  it('removes only the rows it is given, and leaves the orders alone', async () => {
    const ids = (await db.query<{ id: string }>(`select id from public.lists_due_for_cleanup('2027-03-04')`)).rows.map((x) => x.id);
    const n = (await db.query<{ n: number }>(`select public.lists_cleanup_done($1::uuid[]) n`, [ids])).rows[0]!.n;
    expect(n).toBe(1);
    expect((await db.query(`select 1 from list_photos where path='u/a/2.jpg'`)).rows).toHaveLength(1);
    expect((await db.query(`select 1 from orders where id=$1`, [A])).rows).toHaveLength(1);
  });
  it('only the service role may call them', async () => {
    for (const f of ['lists_due_for_cleanup(date)', 'lists_cleanup_done(uuid[])']) {
      for (const role of ['anon', 'authenticated']) {
        const r = await db.query<{ ok: boolean }>(`select has_function_privilege('${role}', 'public.${f}', 'execute') ok`);
        expect(r.rows[0]!.ok).toBe(false);
      }
    }
  });
});

describe('runCleanup core', () => {
  const rows = [{ id: '1', path: 'u/1.jpg' }, { id: '2', path: 'u/2.jpg' }, { id: '3', path: 'u/3.jpg' }];
  it('removes the files, then the rows, and reports the counts', async () => {
    const removeFiles = vi.fn().mockResolvedValue({ failed: [] });
    const done = vi.fn().mockResolvedValue(3);
    const r = await runCleanup({ due: async () => rows, removeFiles, done });
    expect(removeFiles).toHaveBeenCalledWith(['u/1.jpg', 'u/2.jpg', 'u/3.jpg']);
    expect(done).toHaveBeenCalledWith(['1', '2', '3']);
    expect(r).toEqual({ found: 3, removed: 3, failed: 0 });
  });
  it('a file that fails to delete keeps its row for the next run', async () => {
    const done = vi.fn().mockResolvedValue(2);
    const r = await runCleanup({ due: async () => rows, removeFiles: async () => ({ failed: ['u/2.jpg'] }), done });
    expect(done).toHaveBeenCalledWith(['1', '3']);
    expect(r).toEqual({ found: 3, removed: 2, failed: 1 });
  });
  it('a whole storage failure removes no rows', async () => {
    const done = vi.fn();
    const r = await runCleanup({ due: async () => rows, removeFiles: async () => { throw new Error('down'); }, done });
    expect(done).not.toHaveBeenCalled();
    expect(r).toEqual({ found: 3, removed: 0, failed: 3 });
  });
  it('nothing due does nothing', async () => {
    const removeFiles = vi.fn();
    expect(await runCleanup({ due: async () => [], removeFiles, done: vi.fn() })).toEqual({ found: 0, removed: 0, failed: 0 });
    expect(removeFiles).not.toHaveBeenCalled();
  });
  it('works in batches so one run never sends a huge request', async () => {
    const many = Array.from({ length: 250 }, (_, i) => ({ id: String(i), path: `p/${i}.jpg` }));
    const removeFiles = vi.fn().mockResolvedValue({ failed: [] });
    const r = await runCleanup({ due: async () => many, removeFiles, done: async (ids) => ids.length }, 100);
    expect(removeFiles).toHaveBeenCalledTimes(3);
    expect(r.removed).toBe(250);
  });
});
