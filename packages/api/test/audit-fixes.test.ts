// Code audit, 22 Dec 2026 (0055): each test reproduces one defect found by reading the SQL. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `fa550000-0000-4000-8000-00000000000${n}`;
const [CUST, OTHER, PICKER, BILLER, RIDER, OWNER] = [1, 2, 3, 4, 5, 6].map(id) as [string, string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [OTHER]: 'customer', [PICKER]: 'picker', [BILLER]: 'billing', [RIDER]: 'rider', [OWNER]: 'owner' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, role: 'authenticated', user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const one = async <T>(sql: string, p: unknown[] = []) => (await db.query<{ r: T }>(sql, p)).rows[0]!.r;
const product = (name: string, cat: number | null = null) => one<string>(`insert into products (name_ta,name_en,in_delivery,category_id) values ($1,$1,true,$2) returning id r`, [name, cat]);
const variant = async (name: string, price: number, max = 50) => one<string>(`insert into variants (product_id,size_label,mrp,price,max_qty) values ($1,'1 kg',$2,$2,$3) returning id r`, [await product(name), price, max]);
const order = (over: Record<string, unknown> = {}) => {
  const o: Record<string, unknown> = { user_id: CUST, status: 'placed', ...over };
  const k = Object.keys(o);
  return one<number>(`insert into orders (${k.join(',')}) values (${k.map((_, i) => `$${i + 1}`).join(',')}) returning id r`, Object.values(o));
};
const booked = () => one<number>(`select booked r from slots where day='2027-03-01' and part='evening'`);
const setBooked = (n: number) => db.query(`insert into slots (day,part,capacity,booked) values ('2027-03-01','evening',20,$1) on conflict (day,part) do update set booked=$1`, [n]);
const slot = { slot_day: '2027-03-01', slot_part: 'evening' };
const cancel = (who: string, oid: number) => as(who, () => db.query(`select public.set_order_status($1,'cancelled','x')`, [oid]));

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of Object.keys(ROLE).entries()) {
    await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91977755000${i}`]);
    await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N-${ROLE[u]}`]);
  }
}, 120_000);

describe('my_account with a monthly list saved from the app', () => {
  it('counts the photos of a list saved by save_monthly_list instead of failing', async () => {
    await as(CUST, () => db.query(`select public.save_monthly_list('Dec', $1::text[], null, 1)`, [[`${CUST}/saved/a/1.jpg`, `${CUST}/saved/a/2.jpg`]]));
    const a = await as(CUST, () => one<{ monthly: unknown }>('select public.my_account() r'));
    expect(a.monthly).toEqual({ name: 'Dec', items: 2, remind_day: 1 });
  });
});

describe('cancelling gives every booked place back', () => {
  it.each(['list_received', 'priced'])('a list order cancelled at %s returns its place', async (status) => {
    await setBooked(5);
    await cancel(status === 'priced' ? CUST : BILLER, await order({ status, kind: 'list', ...slot }));
    expect(await booked()).toBe(4);
  });
  it('a big list that took two places returns both', async () => {
    await setBooked(5);
    await cancel(CUST, await order({ status: 'priced', kind: 'list', item_count: 41, ...slot }));
    expect(await booked()).toBe(3);
  });
  it('a list of exactly 40 items, and an ordinary order, return one', async () => {
    await setBooked(5);
    await cancel(CUST, await order({ status: 'priced', kind: 'list', item_count: 40, ...slot }));
    await cancel(CUST, await order({ ...slot }));
    expect(await booked()).toBe(3);
  });
});

describe('reorder_product_images', () => {
  it('can be used again and again without mixing two photos', async () => {
    const p = await product('photo-order');
    for (const n of [1, 2, 3]) await as(OWNER, () => db.query(`select public.add_product_images($1,null,$2,$3)`, [p, `t${n}`, `d${n}`]));
    const idOf = (u: string) => one<number>(`select id r from product_images where product_id=$1 and url=$2`, [p, u]);
    const reorder = async (urls: string[]) => { const ids = []; for (const u of urls) ids.push(await idOf(u)); await as(OWNER, () => db.query(`select public.reorder_product_images($1,$2::bigint[])`, [p, ids])); };
    const now = async () => (await db.query<{ u: string }>(`select string_agg(url, '+' order by id) u from product_images where product_id=$1 group by sort order by sort`, [p])).rows.map((r) => r.u);
    await reorder(['t2', 't1', 't3']);
    expect(await now()).toEqual(['t2+d2', 't1+d1', 't3+d3']);
    await reorder(['t1', 't2', 't3']);
    expect(await now()).toEqual(['t1+d1', 't2+d2', 't3+d3']);
    await reorder(['d3', 't1']); // a photo left out goes after the listed ones
    expect(await now()).toEqual(['t3+d3', 't1+d1', 't2+d2']);
  });
});

describe('undoing a pick of an item whose stock is not tracked', () => {
  it('does not make up a stock figure or hide the item', async () => {
    const v = await variant('untracked', 20);
    await db.query(`update variants set stock=null, low_at=3 where id=$1`, [v]);
    const o = await order({ status: 'picking' });
    await db.query(`insert into order_items (order_id,variant_id,qty,price) values ($1,$2,2,20)`, [o, v]);
    const pick = (l: object) => as(PICKER, () => db.query(`select public.record_pick($1,$2::jsonb)`, [o, JSON.stringify([{ variant_id: v, ...l }])]));
    await pick({ picked_qty: 2 });
    await pick({ undo: true });
    expect((await db.query(`select stock, available from variants where id=$1`, [v])).rows[0]).toEqual({ stock: null, available: true });
  });
  it('stock received for an untracked item still starts its count', async () => {
    const v = await variant('untracked-in', 20);
    await db.query(`update variants set stock=null where id=$1`, [v]);
    await as(PICKER, () => db.query(`select public.stock_in(null, $1::jsonb)`, [JSON.stringify([{ variant_id: v, qty: 9 }])]));
    expect(Number(await one(`select stock r from variants where id=$1`, [v]))).toBe(9);
  });
});

describe('demand_lines', () => {
  it("does not show one customer another customer's purchases, even with Supabase's default grants", async () => {
    const v = await variant('demand', 20);
    const o = await order({ user_id: OTHER });
    await db.query(`insert into order_items (order_id,variant_id,qty,price) values ($1,$2,1,20)`, [o, v]);
    expect(await one<boolean>(`select has_table_privilege('authenticated','public.demand_lines','select') or has_table_privilege('anon','public.demand_lines','select') r`)).toBe(false);
    await db.exec('begin');
    try {
      await db.exec(`grant select on demand_lines, orders, order_items, variants to authenticated`);
      expect(await as(CUST, () => one<number>(`select count(*)::int r from demand_lines where user_id <> '${CUST}'`))).toBe(0);
    } finally { await db.exec('rollback'); }
  });
});

describe('record_payment with an empty amount', () => {
  const pay = (oid: number, u: number | null, c: number | null, why: string | null = null) => as(RIDER, () => db.query(`select public.record_payment($1,$2,$3,$4)`, [oid, u, c, why]));
  const out = () => order({ status: 'out', rider_id: RIDER, final_total: 500 });
  it('treats a missing amount as zero, so the checks still run', async () => {
    await expect(pay(await out(), null, 900)).rejects.toMatchObject(msg('overpaid'));
    await expect(pay(await out(), null, 100)).rejects.toMatchObject(msg('reason_required'));
    const o = await out();
    await pay(o, null, 500);
    expect((await db.query(`select status, paid_upi::float8 u, paid_cash::float8 c from orders where id=$1`, [o])).rows[0]).toEqual({ status: 'delivered', u: 0, c: 500 });
  });
});

describe('the zone used for prices is the default address', () => {
  it('cart_quote ignores deleted addresses and prefers the default one', async () => {
    const v = await variant('zone', 100);
    const add = (zone: string) => one<string>(`insert into addresses (user_id,label,zone) values ($1,'home',$2) returning id r`, [CUST, zone]);
    const zone = () => as(CUST, async () => (await one<{ zone: string }>(`select public.cart_quote($1::jsonb) r`, [JSON.stringify([{ variant_id: v, qty: 1 }])])).zone);
    const first = await add('C');
    const second = await add('B');
    await as(CUST, () => db.query(`select public.set_default_address($1)`, [second]));
    expect(await zone()).toBe('B');
    await as(CUST, () => db.query(`select public.delete_address($1)`, [second]));
    expect(await zone()).toBe('C');
    await db.query(`update addresses set zone='A' where id=$1`, [second]);
    await db.query(`update addresses set zone='C' where id=$1`, [first]);
    expect(await zone()).toBe('C');
  });
});

describe('assigning a rider is not a new status for the customer', () => {
  it('sends no second push, and the bill keeps its own time and packer', async () => {
    const o = await order({ status: 'packed', final_total: 100 });
    await db.query(`insert into order_events (order_id,status,by_user,at) values ($1,'packed',$2,'2027-01-01T05:00:00Z'), ($1,'billed',$3,'2027-01-01T06:00:00Z')`, [o, PICKER, BILLER]);
    const pushes = () => one<number>(`select count(*)::int r from notify_outbox where order_id=$1 and kind='packed'`, [o]);
    expect(await pushes()).toBe(1);
    await as(OWNER, () => db.query(`select public.assign_rider($1,$2)`, [o, RIDER]));
    expect(await pushes()).toBe(1);
    await db.query(`update orders set status='billed' where id=$1`, [o]);
    await as(OWNER, () => db.query(`select public.assign_rider($1,$2)`, [o, RIDER]));
    const d = await as(CUST, () => one<{ order: { billed_at: string; packed_by: string }; events: { reason: string | null }[] }>(`select public.order_detail($1) r`, [o]));
    expect(new Date(d.order.billed_at).toISOString()).toBe('2027-01-01T06:00:00.000Z');
    expect(d.order.packed_by).toBe('N-picker');
    expect(d.events.map((e) => e.reason)).not.toContain('rider assigned');
  });
});

describe('record_bill for a photo list', () => {
  const bill = (oid: number, no: string, amt: number) => as(BILLER, async () => (await one<{ flag: boolean }>(`select public.record_bill($1,$2,$3) r`, [oid, no, amt])).flag);
  it('compares with the amount the customer approved', async () => {
    expect(await bill(await order({ status: 'packed', kind: 'list', final_total: 900 }), 'AU-1', 900)).toBe(false);
    expect(await bill(await order({ status: 'packed', kind: 'list', final_total: 900 }), 'AU-2', 1200)).toBe(true);
  });
});

describe('edit_order keeps the checks of place_order', () => {
  const edit = (oid: number, v: string, qty: number) => as(OTHER, () => db.query(`select public.edit_order($1,$2::jsonb)`, [oid, JSON.stringify([{ variant_id: v, qty }])]));
  it('the first cash order cannot be raised over the limit, a UPI one can', async () => {
    await db.query(`delete from orders where user_id=$1`, [OTHER]);
    const a = await one<string>(`insert into addresses (user_id,label,zone) values ($1,'home','A') returning id r`, [OTHER]);
    const v = await variant('big', 1000);
    const o = await order({ user_id: OTHER, kind: 'items', pay_mode: 'cash', address_id: a });
    await expect(edit(o, v, 5)).rejects.toMatchObject(msg('first_order_call'));
    await db.query(`update orders set pay_mode='upi' where id=$1`, [o]);
    await edit(o, v, 5);
    await db.query(`update orders set pay_mode='cash' where id=$1`, [o]);
    await order({ user_id: OTHER, status: 'delivered' });
    await edit(o, v, 6); // no longer the first order
    await db.query(`update profiles set blocked=true where id=$1`, [OTHER]);
    await expect(edit(o, v, 1)).rejects.toMatchObject(msg('blocked'));
    await db.query(`update profiles set blocked=false where id=$1`, [OTHER]);
  });
});

describe('search text', () => {
  const find = async (q: string) => (await one<{ items: { name_en: string }[] }>(`select public.search_products($1) r`, [q])).items.map((i) => i.name_en);
  it('finds a product that has no category', async () => {
    await db.query(`insert into variants (product_id,size_label,mrp,price) values ($1,'1',9,9)`, [await product('Zorbixo')]);
    expect(await find('zorbixo')).toContain('Zorbixo');
  });
  it('follows a renamed category', async () => {
    const c = await one<number>(`insert into categories (name_ta,name_en) values ('க','Oldcatname') returning id r`);
    const p = await product('Catty', c);
    await db.query(`update categories set name_en='Quibbleware' where id=$1`, [c]);
    expect(await one<string>(`select cat_fold r from products where id=$1`, [p])).toContain(await one<string>(`select public.fold('Quibbleware') r`));
  });
});

describe('save_product gives a clear reason', () => {
  const body = (o: object) => ({ name_ta: 'அ', name_en: 'Save', suppliers: [], variants: [{ size_label: 'A', mrp: 9, price: 9 }], ...o });
  const save = (b: object) => as(OWNER, () => one<string>(`select public.save_product($1::jsonb) r`, [JSON.stringify(b)]));
  it('for a removed size that has stock history, a repeated SKU and a repeated supplier', async () => {
    const s = await one<number>(`insert into suppliers (name) values ('AuditS') returning id r`);
    const suppliers = [{ id: s, is_main: true }];
    const p = await save(body({ suppliers, variants: [{ size_label: 'A', mrp: 9, price: 9, sku: 'AUD-1' }, { size_label: 'B', mrp: 9, price: 9 }] }));
    const [a, b] = (await db.query<{ id: string }>(`select id from variants where product_id=$1 order by size_label`, [p])).rows.map((r) => r.id);
    await db.query(`insert into stock_moves (variant_id,kind,qty) values ($1,'in',1)`, [b]);
    await expect(save(body({ id: p, suppliers, variants: [{ id: a, size_label: 'A', mrp: 9, price: 9 }] }))).rejects.toMatchObject(msg('size_in_use'));
    await expect(save(body({ suppliers, variants: [{ size_label: 'A', mrp: 9, price: 9, sku: 'AUD-1' }] }))).rejects.toMatchObject(msg('dup_sku'));
    await expect(save(body({ suppliers: [...suppliers, { id: s, is_main: false }] }))).resolves.toBeTruthy();
  });
});

describe('what the customer types is kept', () => {
  const save = (by: string, name: string) => as(by, () => one<string | null>(`select public.save_my_name($1) r`, [name]));
  const nameOf = (u: string) => one<string | null>(`select name r from profiles where id=$1`, [u]);
  it('the name from the login screen is saved the first time only', async () => {
    await db.query(`update profiles set name=null where id=$1`, [CUST]);
    expect(await save(CUST, '  Lakshmi  ')).toBe('Lakshmi');
    expect(await save(CUST, 'Someone')).toBe('Lakshmi');
    expect(await nameOf(CUST)).toBe('Lakshmi');
    expect(await nameOf(OTHER)).toBe('N-customer');
  });
  it('a name that is too short or too long is refused, and so is a call without login', async () => {
    await expect(save(CUST, 'x')).rejects.toMatchObject(msg('bad_name'));
    await expect(save(CUST, 'x'.repeat(41))).rejects.toMatchObject(msg('bad_name'));
    await db.query(`select set_config('request.jwt.claims', '', false)`);
    await db.exec('set role anon');
    try { await expect(db.query(`select public.save_my_name('Lakshmi')`)).rejects.toMatchObject({ code: '42501' }); } finally { await db.exec('reset role'); }
  });
  it('the note from the cart reaches the picker, and a repeated call does not change it', async () => {
    const a = await one<string>(`insert into addresses (user_id,label,zone) values ($1,'home','A') returning id r`, [CUST]);
    const v = await variant('noted', 600);
    const place = (note: string | null) => as(CUST, () => one<{ order_id: number }>(`select public.place_order(p_address_id => $1, p_items => $2::jsonb, p_missing_rule => 'call', p_pay_mode => 'upi', p_key => 'note-1', p_note => $3) r`, [a, JSON.stringify([{ variant_id: v, qty: 1 }]), note]));
    const o = await place('  ripe tomatoes  ');
    await place('other');
    const seen = await as(PICKER, () => one<{ order: { note: string } }>(`select public.pick_order($1) r`, [o.order_id]));
    expect(seen.order.note).toBe('ripe tomatoes');
  });
});
