// M4.3–M4.9 database rules (0042): save_product, admin_products, categories, today's prices, import.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [OWNER, BILLER] = ['fb100000-0000-4000-8000-000000000001', 'fb100000-0000-4000-8000-000000000002'];
const ROLE: Record<string, string> = { [OWNER]: 'owner', [BILLER]: 'billing' };
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
const rpc = <T = unknown>(by: string, fn: string, ...args: unknown[]) => as(by, async () => (await db.query<{ r: T }>(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(',')}) r`, args.map((a) => (typeof a === 'object' && a !== null && (!Array.isArray(a) || typeof a[0] === 'object') ? JSON.stringify(a) : a)))).rows[0]!.r);
const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(code));
let CAT = 0, SUB = 0, S1 = 0, S2 = 0;
const prod = (over: Record<string, unknown> = {}) => ({
  name_ta: 'அரிசி', name_en: 'Rice', brand: 'Ponni', aliases: ['Arisi', ' ARISI ', 'பச்சரிசி'], category_id: CAT, shelf: 'A1', in_delivery: false,
  suppliers: [{ id: S1, is_main: true }], variants: [{ size_label: '1 kg', mrp: 70, price: 65, sku: 'RICE1' }], ...over });
const save = (p: Record<string, unknown>, by = OWNER) => rpc<string>(by, 'save_product', p);
type Listed = { total: number; rows: { id: string; name_en: string; photos: number; variants: { size_label: string; stock: number | null }[] }[] };
const list = (o: Record<string, unknown> = {}) => rpc<Listed>(OWNER, 'admin_products', { category: null, supplier: null, filter: 'all', q: null, limit: 50, offset: 0, ...o });

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [OWNER, BILLER].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944466000${i}`]);
  for (const u of [OWNER, BILLER]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
  CAT = (await db.query<{ id: number }>(`insert into categories (name_ta,name_en) values ('மளிகை','Grocery') returning id`)).rows[0]!.id;
  SUB = (await db.query<{ id: number }>(`insert into categories (name_ta,name_en,parent_id) values ('அரிசி','Rice',$1) returning id`, [CAT])).rows[0]!.id;
  S1 = (await db.query<{ id: number }>(`insert into suppliers (name) values ('Sri Traders') returning id`)).rows[0]!.id;
  S2 = (await db.query<{ id: number }>(`insert into suppliers (name) values ('Other') returning id`)).rows[0]!.id;
}, 120_000);

describe('save_product (M4.4)', () => {
  it('creates a product with sizes, one main supplier and cleaned aliases (lower-cased, deduped, Tamil kept)', async () => {
    const id = await save(prod());
    const p = (await db.query<{ aliases: string[]; updated_by: string }>(`select aliases, updated_by from products where id=$1`, [id])).rows[0]!;
    expect(p.aliases).toEqual(['arisi', 'பச்சரிசி']);
    expect(p.updated_by).toBe(OWNER);
    expect((await db.query(`select 1 from variants where product_id=$1`, [id])).rows).toHaveLength(1);
  });
  it('only the owner may save', async () => { await fails(save(prod({ name_en: 'X' }), BILLER), 'not_allowed'); });
  it('needs Tamil and English names', async () => {
    await fails(save(prod({ name_ta: ' ' })), 'names_required');
    await fails(save(prod({ name_en: '' })), 'names_required');
  });
  it('needs at least one size, a price above zero, and a price at or under the MRP', async () => {
    await fails(save(prod({ variants: [] })), 'no_sizes');
    await fails(save(prod({ variants: [{ size_label: '1 kg', mrp: 70, price: 0 }] })), 'bad_price');
    await fails(save(prod({ variants: [{ size_label: '1 kg', mrp: 70, price: 71 }] })), 'price_over_mrp');
  });
  it('refuses duplicate size labels', async () => {
    await fails(save(prod({ variants: [{ size_label: '1 kg', mrp: 70, price: 65 }, { size_label: ' 1 KG ', mrp: 70, price: 65 }] })), 'dup_size');
  });
  it('needs exactly one main supplier', async () => {
    await fails(save(prod({ suppliers: [] })), 'supplier_main');
    await fails(save(prod({ suppliers: [{ id: S1, is_main: true }, { id: S2, is_main: true }] })), 'supplier_main');
    await fails(save(prod({ suppliers: [{ id: S1, is_main: false }] })), 'supplier_main');
    await save(prod({ name_en: 'Two', variants: [{ size_label: '1', mrp: 5, price: 5 }], suppliers: [{ id: S1, is_main: true }, { id: S2, is_main: false }] }));
  });
  it('cannot show in the app with fewer than 2 photos; can with 2', async () => {
    const id = await save(prod({ name_en: 'Photos', variants: [{ size_label: '1', mrp: 5, price: 5 }] }));
    await fails(save({ ...prod({ name_en: 'Photos', variants: [{ size_label: '1', mrp: 5, price: 5 }] }), id, in_delivery: true }), 'photos_needed');
    await db.query(`insert into product_images (product_id, kind, url, sort) values ($1,'thumb','t-a',1),($1,'detail','d-a',1)`, [id]); // ONE photo = a thumb row and a detail row
    await fails(save({ ...prod({ name_en: 'Photos', variants: [{ size_label: '1', mrp: 5, price: 5 }] }), id, in_delivery: true }), 'photos_needed'); // one picture is not two
    await db.query(`insert into product_images (product_id, kind, url, sort) values ($1,'thumb','t-b',2),($1,'detail','d-b',2)`, [id]);
    await save({ ...prod({ name_en: 'Photos', variants: [{ size_label: '1', mrp: 5, price: 5 }] }), id, in_delivery: true });
    expect((await db.query<{ in_delivery: boolean }>(`select in_delivery from products where id=$1`, [id])).rows[0]!.in_delivery).toBe(true);
  });
  it('editing keeps the size ids, updates prices, and removes a size nobody ordered', async () => {
    const id = await save(prod({ name_en: 'Edit', variants: [{ size_label: '1 kg', mrp: 70, price: 65 }, { size_label: '5 kg', mrp: 300, price: 280 }] }));
    const vs = (await db.query<{ id: string; size_label: string }>(`select id, size_label from variants where product_id=$1 order by size_label`, [id])).rows;
    await save({ ...prod({ name_en: 'Edit' }), id, variants: [{ id: vs[0]!.id, size_label: '1 kg', mrp: 70, price: 60 }] });
    const after = (await db.query<{ id: string; price: string }>(`select id, price from variants where product_id=$1`, [id])).rows;
    expect(after).toEqual([{ id: vs[0]!.id, price: '60.00' }]);
  });
  it('a size that was ordered cannot be removed', async () => {
    const id = await save(prod({ name_en: 'Used', variants: [{ size_label: 'A', mrp: 9, price: 9 }, { size_label: 'B', mrp: 9, price: 9 }] }));
    const v = (await db.query<{ id: string }>(`select id from variants where product_id=$1 and size_label='B'`, [id])).rows[0]!.id;
    const o = (await db.query<{ id: number }>(`insert into orders (user_id, kind, status) values ($1,'items','placed') returning id`, [OWNER])).rows[0]!.id;
    await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,1,9)`, [o, v]);
    const a = (await db.query<{ id: string }>(`select id from variants where product_id=$1 and size_label='A'`, [id])).rows[0]!.id;
    await fails(save({ ...prod({ name_en: 'Used' }), id, variants: [{ id: a, size_label: 'A', mrp: 9, price: 9 }] }), 'size_in_use');
  });
});

describe('admin_products (M4.3)', () => {
  it('filters by category including sub-categories, by supplier, and searches Tamil and English', async () => {
    await save(prod({ name_en: 'Sona Masoori', name_ta: 'சோனா', category_id: SUB, suppliers: [{ id: S2, is_main: true }], variants: [{ size_label: '1 kg', mrp: 80, price: 75 }] }));
    expect((await list({ category: CAT })).rows.map((r) => r.name_en)).toContain('Sona Masoori');
    expect((await list({ category: SUB })).rows.map((r) => r.name_en)).toEqual(['Sona Masoori']);
    expect((await list({ supplier: S2 })).rows.map((r) => r.name_en)).toEqual(['Sona Masoori', 'Two']); // 'Two' has S2 as a second supplier
    expect((await list({ q: 'சோன' })).rows).toHaveLength(1);
    expect((await list({ q: 'sona mas' })).rows).toHaveLength(1);
  });
  it('low stock means any size at or under its low-at level; hidden means not shown in the app', async () => {
    await db.query(`update variants set stock = 2, low_at = 3 where product_id = (select id from products where name_en='Sona Masoori')`);
    expect((await list({ filter: 'low' })).rows.map((r) => r.name_en)).toEqual(['Sona Masoori']);
    expect((await list({ filter: 'hidden' })).total).toBeGreaterThan(0);
    await db.query(`update products set in_delivery = true where name_en = 'Photos'`);
    expect((await list({ filter: 'hidden' })).rows.map((r) => r.name_en)).not.toContain('Photos');
  });
  it('gives sizes, photo counts and a total, and pages', async () => {
    const all = await list();
    expect(all.total).toBeGreaterThan(3);
    expect((await list({ limit: 2 })).rows).toHaveLength(2);
    expect((await list({ limit: 2, offset: all.total - 1 })).rows).toHaveLength(1);
    expect(all.rows.find((r) => r.name_en === 'Photos')!.photos).toBe(2);
  });
  it('is for staff only', async () => {
    await expect(as('fb100000-0000-4000-8000-0000000000ff', () => db.query(`select public.admin_products('{}'::jsonb)`))).rejects.toBeTruthy();
  });
});

describe('categories (M4.6)', () => {
  const saveCat = (p: Record<string, unknown>, by = OWNER) => rpc<number>(by, 'save_category', p);
  it('adds a category and a sub-category, but not a sub of a sub', async () => {
    const top = await saveCat({ name_ta: 'பால்', name_en: 'Dairy', sort: 5 });
    const sub = await saveCat({ name_ta: 'தயிர்', name_en: 'Curd', parent_id: top });
    await fails(saveCat({ name_ta: 'x', name_en: 'y', parent_id: sub }), 'too_deep');
  });
  it('a category with sub-categories cannot become a sub-category', async () => {
    await fails(saveCat({ id: CAT, name_ta: 'மளிகை', name_en: 'Grocery', parent_id: SUB }), 'too_deep');
  });
  it('needs both names; only the owner', async () => {
    await fails(saveCat({ name_ta: '', name_en: 'x' }), 'names_required');
    await fails(saveCat({ name_ta: 'a', name_en: 'b' }, BILLER), 'not_allowed');
  });
  it('delete is refused while products use it or sub-categories exist', async () => {
    await fails(rpc(OWNER, 'delete_category', SUB), 'category_in_use');
    await fails(rpc(OWNER, 'delete_category', CAT), 'has_children');
    const empty = await saveCat({ name_ta: 'காலி', name_en: 'Empty' });
    expect(await rpc<boolean>(OWNER, 'delete_category', empty)).toBe(true);
  });
  it('reorder saves the order', async () => {
    const a = await saveCat({ name_ta: 'அ', name_en: 'A1' }); const b = await saveCat({ name_ta: 'ஆ', name_en: 'B1' });
    await rpc(OWNER, 'reorder_categories', [b, a]);
    const s = (await db.query<{ id: number; sort: number }>(`select id, sort from categories where id in ($1,$2)`, [a, b])).rows;
    expect(s.find((x) => x.id === b)!.sort).toBeLessThan(s.find((x) => x.id === a)!.sort);
  });
});

describe('today\'s prices (M4.9)', () => {
  let v1 = '', v2 = '';
  beforeAll(async () => {
    const id = await save(prod({ name_en: 'Tomato', name_ta: 'தக்காளி', daily_price: true, variants: [{ size_label: '1 kg', mrp: 60, price: 40 }, { size_label: '500 g', mrp: 35, price: 22 }] }));
    const r = (await db.query<{ id: string; size_label: string }>(`select id, size_label from variants where product_id=$1 order by size_label`, [id])).rows;
    v1 = r.find((x) => x.size_label === '1 kg')!.id; v2 = r.find((x) => x.size_label === '500 g')!.id;
  });
  it('lists the daily-price items', async () => {
    const r = await rpc<{ variant_id: string; name_en: string; price: number }[]>(OWNER, 'daily_price_items');
    expect(r.map((x) => x.name_en)).toEqual(['Tomato', 'Tomato']);
  });
  it('saves only the rows that changed and records the time', async () => {
    const n = await rpc<number>(OWNER, 'save_prices', [{ variant_id: v1, price: 45 }, { variant_id: v2, price: 22 }]);
    expect(n).toBe(1);
    expect((await db.query<{ price: string }>(`select price from variants where id=$1`, [v1])).rows[0]!.price).toBe('45.00');
    expect((await db.query(`select 1 from settings where key='prices_set_at'`)).rows).toHaveLength(1);
  });
  it('a price over the MRP rejects everything', async () => {
    await fails(rpc(OWNER, 'save_prices', [{ variant_id: v2, price: 30 }, { variant_id: v1, price: 61 }]), 'price_over_mrp');
    expect((await db.query<{ price: string }>(`select price from variants where id=$1`, [v2])).rows[0]!.price).toBe('22.00');
  });
  it('is owner only', async () => { await fails(rpc(BILLER, 'save_prices', [{ variant_id: v1, price: 40 }]), 'not_allowed'); });
});

describe('import_products (M4.8)', () => {
  it('imports many products at once, all or nothing, naming the failing row', async () => {
    const good = (n: string) => prod({ name_en: n, variants: [{ size_label: '1', mrp: 10, price: 9 }] });
    expect(await rpc<number>(OWNER, 'import_products', [good('Imp1'), good('Imp2')])).toBe(2);
    await fails(rpc(OWNER, 'import_products', [good('Imp3'), prod({ name_en: 'Bad', variants: [{ size_label: '1', mrp: 10, price: 11 }] })]), 'price_over_mrp@2');
    expect((await db.query(`select 1 from products where name_en='Imp3'`)).rows).toHaveLength(0);
  });
});
