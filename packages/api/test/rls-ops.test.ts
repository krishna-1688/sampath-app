// M2.2 checks in PGlite (pgTAP twins to be ported when Docker runs).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const C1 = '55555555-5555-5555-5555-555555555555';
const C2 = '66666666-6666-6666-6666-666666666666';
const OWN = '77777777-7777-7777-7777-777777777777';
let variant = '';
let delivered = 0;
let placed = 0;

async function as<T>(sub: string, role: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify(role ? { sub, user_role: role } : { sub })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
}
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: '42501' });
const stock = async () => Number((await db.query<{ stock: string }>(`select stock from variants where id=$1`, [variant])).rows[0]!.stock);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, role, ph] of [[C1, 'customer', '+919222200001'], [C2, 'customer', '+919222200002'], [OWN, 'owner', '+919222200003']]) {
    await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, ph]);
    await db.query(`insert into profiles (id, phone, role) values ($1,$2,$3) on conflict (id) do update set role = $3`, [id, ph, role]);
  }
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ('s','s',true) returning id`)).rows[0]!.id;
  variant = (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,stock) values ($1,'1',10,9,10) returning id`, [p])).rows[0]!.id;
  delivered = (await db.query<{ id: number }>(`insert into orders (user_id,status) values ($1,'delivered') returning id`, [C1])).rows[0]!.id;
  placed = (await db.query<{ id: number }>(`insert into orders (user_id,status) values ($1,'placed') returning id`, [C1])).rows[0]!.id;
}, 120_000);

describe('stock_moves', () => {
  it('in adds, pick subtracts, count sets the absolute number', async () => {
    await db.query(`insert into stock_moves (variant_id,kind,qty) values ($1,'in',5)`, [variant]);
    expect(await stock()).toBe(15);
    await db.query(`insert into stock_moves (variant_id,kind,qty) values ($1,'pick',2)`, [variant]);
    expect(await stock()).toBe(13);
    await db.query(`insert into stock_moves (variant_id,kind,qty) values ($1,'count',4)`, [variant]);
    expect(await stock()).toBe(4);
  });
  it('is append-only, even for the owner', async () => {
    await expect(db.query(`update stock_moves set qty = 1`)).rejects.toMatchObject({ code: '42501' });
    await expect(db.query(`delete from stock_moves`)).rejects.toMatchObject({ code: '42501' });
    await as(OWN, 'owner', async () => {
      await denied(db.query(`update stock_moves set qty = 1`));
      await denied(db.query(`delete from stock_moves`));
      await denied(db.query(`insert into stock_moves (variant_id,kind,qty) values ($1,'in',1)`, [variant]));
    });
  });
});

describe('customer tables', () => {
  it('device_tokens: own only', async () => {
    await as(C1, null, async () => { await db.query(`insert into device_tokens (user_id,token) values ($1,'t1')`, [C1]); });
    await as(C2, null, async () => {
      expect((await db.query(`select 1 from device_tokens`)).rows).toHaveLength(0);
      await expect(db.query(`insert into device_tokens (user_id,token) values ($1,'t2')`, [C1])).rejects.toBeDefined();
    });
  });
  it('ratings: only for your own delivered order', async () => {
    await as(C1, null, async () => {
      // since 0019 ratings are written only through rate_order; direct inserts are refused for everyone
      await db.query(`select public.rate_order($1,5)`, [delivered]);
      await expect(db.query(`select public.rate_order($1,4)`, [placed])).rejects.toBeDefined();
      await expect(db.query(`insert into ratings (order_id,user_id,stars) values ($1,$2,5)`, [delivered, C1])).rejects.toBeDefined();
    });
    await as(C2, null, async () => {
      await expect(db.query(`select public.rate_order($1,4)`, [delivered])).rejects.toBeDefined();
      await expect(db.query(`insert into ratings (order_id,user_id,stars) values ($1,$2,4)`, [delivered, C2])).rejects.toBeDefined();
    });
  });
  it('stock_alerts: one row per user per variant', async () => {
    await as(C1, null, async () => {
      await db.query(`insert into stock_alerts (user_id,variant_id) values ($1,$2)`, [C1, variant]);
      await expect(db.query(`insert into stock_alerts (user_id,variant_id) values ($1,$2)`, [C1, variant])).rejects.toMatchObject({ code: '23505' });
    });
  });
  it('list_photos: readable by the order owner, not by another customer', async () => {
    await db.query(`insert into list_photos (order_id,user_id,path) values ($1,$2,'a.jpg')`, [placed, C1]);
    expect(await as(C1, null, async () => (await db.query(`select 1 from list_photos`)).rows.length)).toBe(1);
    expect(await as(C2, null, async () => (await db.query(`select 1 from list_photos`)).rows.length)).toBe(0);
  });
  it('saved_lists: own only', async () => {
    await as(C1, null, async () => { await db.query(`insert into saved_lists (user_id,name) values ($1,'monthly')`, [C1]); });
    expect(await as(C2, null, async () => (await db.query(`select 1 from saved_lists`)).rows.length)).toBe(0);
  });
});

describe('cash_settlements and leads', () => {
  it('cash_settlements is owner only', async () => {
    await as(OWN, 'owner', async () => { await db.query(`insert into cash_settlements (rider_id,day,expected,received) values ($1,current_date,100,100)`, [C2]); });
    expect(await as(C1, null, async () => (await db.query(`select 1 from cash_settlements`)).rows.length)).toBe(0);
    await as(C1, null, async () => { await expect(db.query(`insert into cash_settlements (rider_id,day,expected,received) values ($1,current_date,1,1)`, [C1])).rejects.toBeDefined(); });
  });
  it('leads: a customer can add their own but not read them', async () => {
    await as(C1, null, async () => { await db.query(`insert into leads (user_id,village) values ($1,'far')`, [C1]); });
    expect(await as(C1, null, async () => (await db.query(`select 1 from leads`)).rows.length)).toBe(0);
    expect(await as(OWN, 'owner', async () => (await db.query(`select 1 from leads`)).rows.length)).toBe(1);
  });
});
