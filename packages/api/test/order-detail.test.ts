// M8.3: order_detail gives the customer the timeline, item lines, and (once out) the rider's name and phone.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const C1 = 'c2000000-0000-4000-8000-000000000001';
const C2 = 'c2000000-0000-4000-8000-000000000002';
const R = 'c2000000-0000-4000-8000-000000000003';
let v1 = '', v2 = '';
type Detail = { order: { id: number; status: string; rider_name: string | null; rider_phone: string | null; total: number }; items: { variant_id: string; name_en: string; qty: number; picked_qty: number | null; line_status: string; swap_name_en: string | null }[]; events: { status: string; reason: string | null; at: string }[] };

const as = async <T>(sub: string | null, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub, user_role: 'customer' }) : '']);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const detail = (sub: string | null, id: number) => as(sub, async () => (await db.query<{ r: Detail }>(`select public.order_detail($1) r`, [id])).rows[0]!.r);
const mk = async (user: string, status: string, rider: string | null = null) =>
  (await db.query<{ id: number }>(`insert into orders (user_id,status,est_total,rider_id) values ($1,$2,276,$3) returning id`, [user, status, rider])).rows[0]!.id;
const mkVariant = async (name: string) => {
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ($1,$1,true) returning id`, [name])).rows[0]!.id;
  return (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,stock) values ($1,'1 kg',10,10,50) returning id`, [p])).rows[0]!.id;
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[C1, '1'], [C2, '2'], [R, '3']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, `+91966660200${ph}`]);
  await db.query(`update profiles set name='Ravi', role='rider' where id=$1`, [R]);
  [v1, v2] = [await mkVariant('Urad dal'), await mkVariant('Toor dal')] as [string, string];
}, 120_000);

describe('order_detail', () => {
  it('gives the shop phone only when the owner has set one', async () => {
    const o = await mk(C1, 'picking');
    expect((await detail(C1, o)).order).toMatchObject({ shop_phone: null });
    await db.query(`update settings set value = '"+910000000000"' where key='shop_phone'`);
    expect((await detail(C1, o)).order).toMatchObject({ shop_phone: '+910000000000' });
    await db.query(`update settings set value = 'null' where key='shop_phone'`);
  });
  it('the owner sees items with picked state and swap names', async () => {
    const o = await mk(C1, 'picking');
    await db.query(`insert into order_items (order_id,variant_id,qty,price,picked_qty,line_status) values ($1,$2,2,10,2,'ok')`, [o, v1]);
    await db.query(`insert into order_items (order_id,variant_id,qty,price,picked_qty,line_status,swap_id) values ($1,$2,1,10,0,'swapped',$3)`, [o, v2, v1]);
    const d = await detail(C1, o);
    expect(d.items.map((i) => [i.name_en, i.line_status, i.picked_qty])).toEqual(expect.arrayContaining([['Urad dal', 'ok', 2], ['Toor dal', 'swapped', 0]]));
    expect(d.items.find((i) => i.name_en === 'Toor dal')!.swap_name_en).toBe('Urad dal');
  });
  it("another customer cannot read it, and a missing order looks the same", async () => {
    const o = await mk(C1, 'placed');
    await expect(detail(C2, o)).rejects.toMatchObject({ message: expect.stringContaining('no_such_order') });
    await expect(detail(C1, 999999)).rejects.toMatchObject({ message: expect.stringContaining('no_such_order') });
    await expect(detail(null, o)).rejects.toMatchObject({ message: expect.stringContaining('login_required') });
  });
  it('rider name and phone appear only once the order is out', async () => {
    const billed = await mk(C1, 'billed', R);
    expect((await detail(C1, billed)).order.rider_name).toBeNull();
    const out = await mk(C1, 'out', R);
    const d = await detail(C1, out);
    expect(d.order.rider_name).toBe('Ravi');
    expect(d.order.rider_phone).toMatch(/^\+91/);
  });
  it('events come in time order with reasons (a return shows why)', async () => {
    const o = await mk(C1, 'returned');
    await db.query(`insert into order_events (order_id,status,at) values ($1,'placed', now() - interval '3 hours'), ($1,'out', now() - interval '1 hour')`, [o]);
    await db.query(`insert into order_events (order_id,status,reason,at) values ($1,'returned','Nobody at home', now())`, [o]);
    const d = await detail(C1, o);
    expect(d.events.map((e) => e.status)).toEqual(['placed', 'out', 'returned']);
    expect(d.events[2]!.reason).toBe('Nobody at home');
  });
});

describe('order_detail bill fields (M8.6)', () => {
  it('gives estimate, final amount, fee, payment, bill time, packer and customer for the bill view', async () => {
    const o = await mk(C1, 'delivered', R);
    await db.query(`update orders set final_total=300, fee=10, paid_upi=300, paid_cash=0, bill_no='SD-9', pay_mode='upi' where id=$1`, [o]);
    await db.query(`update profiles set name='Lakshmi' where id=$1`, [C1]);
    await db.query(`insert into order_events (order_id,status,by_user,at) values ($1,'packed',$2, now() - interval '2 hours'), ($1,'billed',$2, now() - interval '1 hour')`, [o, R]);
    const d = (await detail(C1, o)).order as Record<string, unknown>;
    expect(Number(d.est_total)).toBe(276);
    expect(Number(d.final_total)).toBe(300);
    expect(Number(d.fee)).toBe(10);
    expect([Number(d.paid_upi), Number(d.paid_cash)]).toEqual([300, 0]);
    expect(d.bill_no).toBe('SD-9');
    expect(d.billed_at).toBeTruthy();
    expect(d.packed_by).toBe('Ravi');
    expect(d.customer_name).toBe('Lakshmi');
  });
  it('before billing there is no bill time and final_total stays null', async () => {
    const o = await mk(C1, 'placed');
    const d = (await detail(C1, o)).order as Record<string, unknown>;
    expect(d.final_total).toBeNull();
    expect(d.billed_at).toBeNull();
  });
  it('includes my rating when there is one', async () => {
    const o = await mk(C1, 'delivered');
    expect(((await detail(C1, o)).order as Record<string, unknown>).rating).toBeNull();
    await db.query(`insert into ratings (order_id,user_id,stars,comment) values ($1,$2,4,'On time')`, [o, C1]);
    expect(((await detail(C1, o)).order as Record<string, unknown>).rating).toEqual({ stars: 4, comment: 'On time' });
  });
});
