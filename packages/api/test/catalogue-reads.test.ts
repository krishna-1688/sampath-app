// M4.3/M4.4/M4.6/M4.7 reads (0043): category tree with counts, one product for the form, suppliers.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [OWNER, PICKER, CUST] = ['fb200000-0000-4000-8000-000000000001', 'fb200000-0000-4000-8000-000000000002', 'fb200000-0000-4000-8000-000000000003'];
const ROLE: Record<string, string> = { [OWNER]: 'owner', [PICKER]: 'picker', [CUST]: 'customer' };
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
const rpc = <T = unknown>(by: string, fn: string, arg?: unknown) => as(by, async () => (await db.query<{ r: T }>(`select public.${fn}(${arg === undefined ? '' : '$1'}) r`, arg === undefined ? [] : [typeof arg === 'object' ? JSON.stringify(arg) : arg])).rows[0]!.r);
const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(code));
let CAT = 0, SUB = 0, PID = '', S1 = 0;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [OWNER, PICKER, CUST].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944467000${i}`]);
  for (const u of [OWNER, PICKER, CUST]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
  CAT = (await db.query<{ id: number }>(`insert into categories (name_ta,name_en,sort) values ('மளிகை','Grocery',1) returning id`)).rows[0]!.id;
  SUB = (await db.query<{ id: number }>(`insert into categories (name_ta,name_en,parent_id,sort) values ('அரிசி','Rice',$1,1) returning id`, [CAT])).rows[0]!.id;
  S1 = (await db.query<{ id: number }>(`insert into suppliers (name, phone) values ('Sri Traders','9000000001') returning id`)).rows[0]!.id;
  PID = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,category_id) values ('அ','A',$1) returning id`, [SUB])).rows[0]!.id;
  await db.query(`insert into variants (product_id,size_label,mrp,price,sku) values ($1,'1 kg',10,9,'S1')`, [PID]);
  await db.query(`insert into product_suppliers (product_id, supplier_id, is_main) values ($1,$2,true)`, [PID, S1]);
  await db.query(`insert into product_images (product_id,kind,url,sort) values ($1,'thumb','t1',1),($1,'detail','d1',1)`, [PID]);
}, 120_000);

describe('admin_categories', () => {
  it('gives the tree with product counts (a parent counts its children)', async () => {
    const t = await rpc<{ id: number; parent_id: number | null; products: number; name_en: string }[]>(OWNER, 'admin_categories');
    expect(t.find((c) => c.id === SUB)).toMatchObject({ parent_id: CAT, products: 1 });
    expect(t.find((c) => c.id === CAT)).toMatchObject({ parent_id: null, products: 1 });
  });
  it('is for staff only', async () => { await fails(rpc(CUST, 'admin_categories'), 'not_allowed'); });
});

describe('admin_product (the form)', () => {
  it('returns the product with sizes, suppliers and photos', async () => {
    const p = await rpc<{ product: { name_en: string; category_id: number }; variants: { size_label: string; sku: string }[]; suppliers: { id: number; is_main: boolean }[]; images: { kind: string; url: string }[] }>(OWNER, 'admin_product', PID);
    expect(p.product).toMatchObject({ name_en: 'A', category_id: SUB });
    expect(p.variants).toMatchObject([{ size_label: '1 kg', sku: 'S1' }]);
    expect(p.suppliers).toEqual([{ id: S1, name: 'Sri Traders', is_main: true }]);
    expect(p.images).toHaveLength(2);
  });
  it('says when it does not exist', async () => { await fails(rpc(OWNER, 'admin_product', 'fb200000-0000-4000-8000-0000000000aa'), 'no_such_product'); });
});

describe('suppliers (M4.7)', () => {
  it('lists them for staff with their item counts', async () => {
    const l = await rpc<{ id: number; name: string; items: number; delayed: boolean }[]>(PICKER, 'list_suppliers');
    expect(l.find((s) => s.id === S1)).toMatchObject({ name: 'Sri Traders', items: 1, delayed: false });
  });
  it('the owner adds and edits one; the name is required; others cannot', async () => {
    const id = await rpc<number>(OWNER, 'save_supplier', { name: 'New Co', phone: '9111111111', visit_day: 'Mon', lead_days: 2, notes: 'n' });
    await rpc(OWNER, 'save_supplier', { id, name: 'New Co 2', lead_days: 3 });
    expect((await db.query<{ name: string; lead_days: number }>(`select name, lead_days from suppliers where id=$1`, [id])).rows[0]).toEqual({ name: 'New Co 2', lead_days: 3 });
    await fails(rpc(OWNER, 'save_supplier', { name: ' ' }), 'name_required');
    await fails(rpc(PICKER, 'save_supplier', { name: 'x' }), 'not_allowed');
  });
});
