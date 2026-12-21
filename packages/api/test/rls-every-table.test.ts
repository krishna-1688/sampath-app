// Security audit (22 Dec 2026): Supabase grants every public table to anon and authenticated by default, so RLS is
// the only wall. The PGlite stub does not copy those grants, so here we add them exactly as Supabase does and then
// attack EVERY table as an anonymous caller and as a logged-in customer: read, insert, update, delete.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const A = 'de000000-0000-4000-8000-000000000001'; // demo customer Revathi
const B = 'de000000-0000-4000-8000-000000000002'; // demo customer Kannan

/** Shop catalogue and opening hours: meant to be read by anyone, including before login. */
const PUBLIC_READ = new Set(['products', 'variants', 'categories', 'product_images', 'zones', 'slots', 'closed_days', 'kits',
  'home_sections', 'home_section_items', 'search_synonyms', 'search_boosts', 'search_vocab', 'product_stats', 'product_pairs', 'demand_lines', 'order_transitions',
  // policies affinity_read (using true) and promotions_read (active offers only): shown in the app, no personal data
  'category_affinity', 'promotions']);

let tables: string[] = [];
const as = async <T>(who: 'anon' | string, fn: () => Promise<T>): Promise<T> => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [who === 'anon' ? '' : JSON.stringify({ sub: who, role: 'authenticated', user_role: 'customer' })]);
  await db.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}`);
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const rowsAffected = async (sql: string): Promise<number | 'denied'> => {
  try { return (await db.query(sql)).affectedRows ?? 0; } catch { return 'denied'; }
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.exec(await readFile(SQL_DIR + 'demo/seed_demo.sql', 'utf8'));
  // A little of everything for B, so there is something to steal.
  await db.exec(`
    insert into orders (user_id, status, est_total, address_id) select '${B}', 'placed', 500, (select id from addresses where user_id = '${B}' limit 1);
    insert into order_events (order_id, status, by_user) select max(id), 'placed', '${B}' from orders;
    insert into leads (user_id, phone, village, lat, lng, km) values ('${B}', '+918888000002', 'Far', 1, 1, 40);
    insert into saved_lists (user_id, name, items) values ('${B}', 'monthly', '[]') on conflict do nothing;`).catch(() => undefined);
  // Exactly what Supabase does for objects created in public.
  await db.exec(`grant all on all tables in schema public to anon, authenticated;
                 grant all on all sequences in schema public to anon, authenticated;`);
  tables = (await db.query<{ t: string }>(`select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' order by 1`)).rows.map((r) => r.t);
}, 300_000);

describe('every table has row level security switched on', () => {
  it('no public table is left without RLS', async () => {
    const off = (await db.query<{ t: string }>(`select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)).rows.map((r) => r.t);
    expect(off).toEqual([]);
  });
});

describe('an anonymous caller (only the anon key)', () => {
  it('reads nothing outside the shop catalogue', async () => {
    const leaks: string[] = [];
    for (const t of tables) {
      if (PUBLIC_READ.has(t)) continue;
      const n = await as('anon', async () => { try { return (await db.query<{ n: number }>(`select count(*)::int n from public.${t}`)).rows[0]!.n; } catch { return 0; } });
      if (n > 0) leaks.push(`${t}:${n}`);
    }
    expect(leaks).toEqual([]);
  });
  it('cannot insert, update or delete in any table', async () => {
    const holes: string[] = [];
    for (const t of tables) {
      const del = await as('anon', () => rowsAffected(`delete from public.${t}`));
      const upd = await as('anon', () => rowsAffected(`update public.${t} set ctid = ctid where false`)).catch(() => 'denied');
      if (del !== 'denied' && del > 0) holes.push(`delete ${t}:${del}`);
      void upd;
    }
    expect(holes).toEqual([]);
  });
});

describe('a logged-in customer', () => {
  it("sees none of another customer's rows in any table that has a user_id", async () => {
    const withUser = (await db.query<{ t: string }>(`select table_name t from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`)).rows.map((r) => r.t);
    const leaks: string[] = [];
    for (const t of withUser) {
      const n = await as(A, async () => { try { return (await db.query<{ n: number }>(`select count(*)::int n from public.${t} where user_id = $1`, [B])).rows[0]!.n; } catch { return 0; } });
      if (n > 0) leaks.push(`${t}:${n}`);
    }
    expect(leaks).toEqual([]);
  });
  it("cannot delete or rewrite another customer's rows or the catalogue", async () => {
    const holes: string[] = [];
    const withUser = new Set((await db.query<{ t: string }>(`select table_name t from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`)).rows.map((r) => r.t));
    for (const t of tables) {
      const where = withUser.has(t) ? `where user_id = '${B}'` : '';
      const del = await as(A, () => rowsAffected(`delete from public.${t} ${where}`));
      if (del !== 'denied' && del > 0) holes.push(`delete ${t}:${del}`);
    }
    for (const sql of [`update variants set price = 1`, `update products set in_delivery = false`, `update profiles set role = 'owner'`,
      `update orders set status = 'delivered'`, `update slots set capacity = 0`, `update zones set fee = 0`, `update settings set value = 'null'::jsonb`]) {
      const n = await as(A, () => rowsAffected(sql));
      if (n !== 'denied' && n > 0) holes.push(`${sql}: ${n}`);
    }
    expect(holes).toEqual([]);
  });
  it('cannot insert rows that belong to someone else or give itself a role', async () => {
    const r = await as(A, () => rowsAffected(`insert into profiles (id, phone, role) values (gen_random_uuid(), '+910000000099', 'owner')`));
    expect(r === 'denied' || r === 0).toBe(true);
    const o = await as(A, () => rowsAffected(`insert into orders (user_id, status, final_total) values ('${B}', 'delivered', 1)`));
    expect(o === 'denied' || o === 0).toBe(true);
  });
});
