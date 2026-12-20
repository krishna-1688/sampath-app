// M2.5: the seed has what the pilot's local setup needs (PGlite twin of supabase/tests/seed.test.sql).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const one = async (sql: string) => Number(Object.values((await db.query<Record<string, string>>(sql)).rows[0]!)[0]);
beforeAll(async () => { await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8')); }, 120_000);

describe('seed', () => {
  it('has 3 zones', async () => expect(await one(`select count(*) from zones`)).toBe(3));
  it('every product has at least one variant', async () =>
    expect(await one(`select count(*) from products p where not exists (select 1 from variants v where v.product_id = p.id)`)).toBe(0));
  it('every in_delivery product has Tamil and English names', async () =>
    expect(await one(`select count(*) from products where in_delivery and (coalesce(btrim(name_ta),'')='' or coalesce(btrim(name_en),'')='')`)).toBe(0));
  it('has one profile for each role', async () => {
    for (const role of ['customer', 'rider', 'picker', 'billing', 'owner'])
      expect(await one(`select count(*) from profiles where role = '${role}' and phone like '+9199999000%'`), role).toBe(1);
  });
  it('test OTP numbers in config.toml match the seed users', async () => {
    const toml = await readFile(SQL_DIR + 'config.toml', 'utf8');
    for (let i = 1; i <= 5; i++) expect(toml).toContain(`91999990000${i} = "123456"`);
  });
});
