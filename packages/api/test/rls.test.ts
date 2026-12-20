// M2.1 policy checks run in PGlite against the real migrations (the pgTAP twins in supabase/tests run once Docker works).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';
const OWNER = '33333333-3333-3333-3333-333333333333';
const PICKER = '44444444-4444-4444-4444-444444444444';
let visible = '';
let hidden = '';
let variantId = '';

/** Runs fn as a database role with PostgREST-style JWT claims, then goes back to the superuser. */
async function as<T>(role: 'anon' | 'authenticated', claims: Record<string, string> | null, fn: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims ? JSON.stringify(claims) : '']);
  await db.exec(`set role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: '42501' });

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, role, phone] of [[U1, 'customer', '+919111100001'], [U2, 'customer', '+919111100002'], [OWNER, 'owner', '+919111100003'], [PICKER, 'picker', '+919111100004']]) {
    await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [id, phone]);
    await db.query(`insert into profiles (id, phone, role, name) values ($1,$2,$3,'t') on conflict (id) do update set role = $3`, [id, phone, role]);
  }
  visible = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ('rls-visible','rls-visible',true) returning id`)).rows[0]!.id;
  hidden = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ('rls-hidden','rls-hidden',false) returning id`)).rows[0]!.id;
  for (const p of [visible, hidden]) {
    const r = await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price) values ($1,'1 kg',100,90) returning id`, [p]);
    if (p === visible) variantId = r.rows[0]!.id;
  }
  await db.query(`insert into addresses (user_id,label) values ($1,'home')`, [U1]);
  await db.query(`insert into orders (user_id,status) values ($1,'placed')`, [U1]);
}, 120_000);

describe('RLS (M2.1)', () => {
  it('every public table has row level security on', async () => {
    const r = await db.query(`select tablename from pg_tables where schemaname='public' and not rowsecurity`);
    expect(r.rows).toEqual([]);
  });
  it('anon sees only in_delivery products and their variants', async () => {
    const names = await as('anon', null, async () => (await db.query<{ name_en: string }>(`select name_en from products where name_en like 'rls-%'`)).rows.map((x) => x.name_en));
    expect(names).toEqual(['rls-visible']);
    const n = await as('anon', null, async () => (await db.query(`select 1 from variants where product_id = $1`, [hidden])).rows.length);
    expect(n).toBe(0);
  });
  it("a customer cannot read another customer's address, order or profile", async () => {
    const mine = await as('authenticated', { sub: U1 }, async () => ({
      a: (await db.query(`select 1 from addresses`)).rows.length,
      o: (await db.query(`select 1 from orders`)).rows.length,
    }));
    expect(mine).toEqual({ a: 1, o: 1 });
    const other = await as('authenticated', { sub: U2 }, async () => ({
      a: (await db.query(`select 1 from addresses`)).rows.length,
      o: (await db.query(`select 1 from orders`)).rows.length,
      p: (await db.query(`select 1 from profiles where id = $1`, [U1])).rows.length,
    }));
    expect(other).toEqual({ a: 0, o: 0, p: 0 });
  });
  it('customers cannot insert or update orders, order_items or slots', async () => {
    await as('authenticated', { sub: U1 }, async () => {
      await denied(db.query(`insert into orders (user_id,status) values ($1,'placed')`, [U1]));
      await denied(db.query(`update orders set status='delivered'`));
      await denied(db.query(`insert into order_items (order_id,variant_id,qty,price) values (1,$1,1,1)`, [variantId]));
      await denied(db.query(`insert into slots (day,part,capacity) values (current_date,'morning',5)`));
      await denied(db.query(`update slots set capacity = 999`));
    });
  });
  it('owner can change a price, picker cannot', async () => {
    await as('authenticated', { sub: OWNER, user_role: 'owner' }, async () => {
      expect((await db.query(`update variants set price = 80 where id = $1`, [variantId])).affectedRows).toBe(1);
    });
    await as('authenticated', { sub: PICKER, user_role: 'picker' }, async () => {
      expect((await db.query(`update variants set price = 1 where id = $1`, [variantId])).affectedRows).toBe(0); // RLS hides the row
    });
    const p = (await db.query<{ price: string }>(`select price from variants where id = $1`, [variantId])).rows[0]!.price;
    expect(Number(p)).toBe(80);
  });
  it('price above MRP is rejected by the check', async () => {
    await expect(db.query(`update variants set price = 101 where id = $1`, [variantId])).rejects.toMatchObject({ code: '23514' });
  });
  it('a customer cannot make themselves owner', async () => {
    await as('authenticated', { sub: U1 }, async () => {
      await expect(db.query(`update profiles set role='owner' where id = $1`, [U1])).rejects.toBeDefined();
    });
    const r = (await db.query<{ role: string }>(`select role from profiles where id = $1`, [U1])).rows[0]!.role;
    expect(r).toBe('customer');
  });
});
