// M12.1 rider_run, M12.4 record_payment, M12.5 settle_cash, M9.4 assign_rider, M4.7 supplier delay, M10.5 stock_in. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f0000000-0000-4000-8000-00000000000${n}`;
const [CUST, RIDER, RIDER2, BILLER, OWNER, PICKER] = [1, 2, 3, 4, 5, 6].map(id) as [string, string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [RIDER]: 'rider', [RIDER2]: 'rider', [BILLER]: 'billing', [OWNER]: 'owner', [PICKER]: 'picker' };
const TODAY = '2027-01-04';
const msg = (m: string) => ({ message: expect.stringContaining(m) });

const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const call = <T = unknown>(sub: string, sql: string, args: unknown[]) => as(sub, async () => (await db.query<{ r: T }>(`select ${sql} r`, args)).rows[0]!.r);
const mkOrder = async (status: string, o: { rider?: string; km?: number; total?: number; day?: string; cash?: number } = {}) => {
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',$2,'A') returning id`, [CUST, o.km ?? 1])).rows[0]!.id;
  return (await db.query<{ id: number }>(
    `insert into orders (user_id,address_id,status,est_total,final_total,rider_id,slot_day,slot_part,paid_cash,paid_upi) values ($1,$2,$3,$4,$4,$5,$6,'evening',$7,0) returning id`,
    [CUST, a, status, o.total ?? 500, o.rider ?? RIDER, o.day ?? TODAY, o.cash ?? 0])).rows[0]!.id;
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, RIDER, RIDER2, BILLER, OWNER, PICKER])
    await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198880${u.slice(-4)}`]);
  for (const u of [CUST, RIDER, RIDER2, BILLER, OWNER, PICKER]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
}, 120_000);

describe('rider_run (M12.1)', () => {
  it("shows only the rider's own orders for today, nearest first, with sums", async () => {
    const far = await mkOrder('out', { km: 6, total: 300 });
    const near = await mkOrder('out', { km: 2, total: 200 });
    const done = await mkOrder('delivered', { km: 4, total: 100, cash: 100 });
    await db.query(`update orders set paid_cash=100 where id=$1`, [done]);
    await mkOrder('out', { rider: RIDER2, km: 1 });                // someone else's
    await mkOrder('out', { km: 1, day: '2027-01-05' });           // another day
    const r = await as(RIDER, async () => (await db.query<{ r: { orders: { order_id: number }[]; delivered: number; collected: string; to_collect: string } }>(`select public._rider_run_at($1::timestamptz) r`, [`${TODAY}T14:00:00+05:30`])).rows[0]!.r).catch(() => null);
    // _rider_run_at is internal and not granted to apps, so go through the owner of the function:
    const run = r ?? (await db.query<{ r: { orders: { order_id: number; km: number }[]; delivered: number; collected: number; to_collect: number } }>(
      `select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: RIDER, user_role: 'rider' })]
    ).then(async () => (await db.query<{ r: never }>(`select public._rider_run_at($1::timestamptz) r`, [`${TODAY}T14:00:00+05:30`])).rows[0]!.r));
    const ids = (run as { orders: { order_id: number }[] }).orders.map((o) => o.order_id);
    expect(ids.slice(0, 3)).toEqual([near, done, far]); // 2 km, 4 km, 6 km
    expect(ids).toHaveLength(3);
    expect((run as { delivered: number }).delivered).toBe(1);
    expect(Number((run as { collected: number }).collected)).toBe(100);
    expect(Number((run as { to_collect: number }).to_collect)).toBe(500);
  });
  it('a customer cannot call rider_run', async () => {
    await expect(call(CUST, 'public.rider_run()', [])).rejects.toMatchObject(msg('not_allowed'));
  });
});

describe('record_payment (M12.4)', () => {
  it('only the assigned rider; UPI + cash must equal the bill', async () => {
    const o = await mkOrder('out', { total: 500 });
    await expect(call(RIDER2, 'public.record_payment($1,$2,$3,null)', [o, 500, 0])).rejects.toMatchObject(msg('not_your_order'));
    await expect(call(CUST, 'public.record_payment($1,$2,$3,null)', [o, 500, 0])).rejects.toMatchObject(msg('not_allowed'));
    await expect(call(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 400, 200])).rejects.toMatchObject(msg('overpaid'));
    await call(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 300, 200]);
    const row = (await db.query<{ status: string; paid_upi: string; paid_cash: string }>(`select status, paid_upi, paid_cash from orders where id=$1`, [o])).rows[0]!;
    expect(row).toEqual({ status: 'delivered', paid_upi: '300.00', paid_cash: '200.00' });
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='delivered' and by_user=$2`, [o, RIDER])).rows).toHaveLength(1);
  });
  it('a short payment needs a reason', async () => {
    const o = await mkOrder('out', { total: 500 });
    await expect(call(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 0, 450])).rejects.toMatchObject(msg('reason_required'));
    await call(RIDER, 'public.record_payment($1,$2,$3,$4)', [o, 0, 450, 'customer short of cash']);
  });
  it('replaying the same payment is a no-op; a different one is refused', async () => {
    const o = await mkOrder('out', { total: 100 });
    const first = await call<{ repeat: boolean }>(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 0, 100]);
    const again = await call<{ repeat: boolean }>(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 0, 100]);
    expect([first.repeat, again.repeat]).toEqual([false, true]);
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='delivered'`, [o])).rows).toHaveLength(1);
    await expect(call(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 100, 0])).rejects.toMatchObject(msg('already_recorded'));
  });
  it('only from out; no negative or 3-decimal amounts', async () => {
    const billed = await mkOrder('billed');
    await expect(call(RIDER, 'public.record_payment($1,$2,$3,null)', [billed, 0, 500])).rejects.toMatchObject(msg('invalid_transition'));
    const o = await mkOrder('out');
    await expect(call(RIDER, 'public.record_payment($1,$2,$3,null)', [o, -1, 501])).rejects.toMatchObject(msg('bad_amount'));
    await expect(call(RIDER, 'public.record_payment($1,$2,$3,null)', [o, 0.001, 499])).rejects.toMatchObject(msg('bad_amount'));
  });
});

describe('settle_cash (M12.5)', () => {
  it('expected is the cash the rider took that day; a match settles; twice is refused', async () => {
    const day = '2027-02-01';
    await mkOrder('delivered', { rider: RIDER2, day, cash: 120 });
    await mkOrder('delivered', { rider: RIDER2, day, cash: 80 });
    await mkOrder('delivered', { rider: RIDER2, day: '2027-02-02', cash: 999 }); // another day
    const r = await call<{ expected: number; difference: number }>(OWNER, 'public.settle_cash($1,$2,$3,null)', [RIDER2, day, 200]);
    expect(Number(r.expected)).toBe(200);
    expect(Number(r.difference)).toBe(0);
    await expect(call(OWNER, 'public.settle_cash($1,$2,$3,null)', [RIDER2, day, 200])).rejects.toMatchObject(msg('already_settled'));
  });
  it('a difference needs a note and is recorded with it', async () => {
    const day = '2027-02-03';
    await mkOrder('delivered', { rider: RIDER, day, cash: 300 });
    await expect(call(OWNER, 'public.settle_cash($1,$2,$3,null)', [RIDER, day, 250])).rejects.toMatchObject(msg('note_required'));
    const r = await call<{ difference: number }>(OWNER, 'public.settle_cash($1,$2,$3,$4)', [RIDER, day, 250, '50 given as change']);
    expect(Number(r.difference)).toBe(-50);
    expect((await db.query<{ note: string }>(`select note from cash_settlements where rider_id=$1 and day=$2`, [RIDER, day])).rows[0]!.note).toBe('50 given as change');
  });
  it('only the owner settles', async () => {
    for (const u of [BILLER, RIDER, CUST]) await expect(call(u, 'public.settle_cash($1,$2,$3,null)', [RIDER, '2027-03-01', 0])).rejects.toMatchObject(msg('not_allowed'));
  });
});

describe('assign_rider (M9.4)', () => {
  it('billing or owner assigns a real rider and it is logged', async () => {
    const o = await mkOrder('billed', { rider: RIDER });
    await call(BILLER, 'public.assign_rider($1,$2)', [o, RIDER2]);
    expect((await db.query<{ rider_id: string }>(`select rider_id from orders where id=$1`, [o])).rows[0]!.rider_id).toBe(RIDER2);
    expect((await db.query(`select 1 from order_events where order_id=$1 and reason='rider assigned'`, [o])).rows).toHaveLength(1);
  });
  it('refuses a non-rider, a picker caller and a closed order', async () => {
    const o = await mkOrder('billed');
    await expect(call(BILLER, 'public.assign_rider($1,$2)', [o, PICKER])).rejects.toMatchObject(msg('not_a_rider'));
    await expect(call(PICKER, 'public.assign_rider($1,$2)', [o, RIDER])).rejects.toMatchObject(msg('not_allowed'));
    await expect(call(BILLER, 'public.assign_rider($1,$2)', [await mkOrder('delivered'), RIDER])).rejects.toMatchObject(msg('order_closed'));
  });
});

describe('suppliers (M4.7) and stock in (M10.5)', () => {
  let sup = 0, vMain = '', vOther = '', vLow = '';
  beforeAll(async () => {
    sup = (await db.query<{ id: number }>(`insert into suppliers (name) values ('S') returning id`)).rows[0]!.id;
    const other = (await db.query<{ id: number }>(`insert into suppliers (name) values ('T') returning id`)).rows[0]!.id;
    const mk = async (main: number, avail = true) => {
      const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ('s','s',true) returning id`)).rows[0]!.id;
      await db.query(`insert into product_suppliers (product_id, supplier_id, is_main) values ($1,$2,true)`, [p, main]);
      return (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,stock,available) values ($1,'1',10,10,5,$2) returning id`, [p, avail])).rows[0]!.id;
    };
    [vMain, vOther, vLow] = [await mk(sup), await mk(other), await mk(sup, false)] as [string, string, string];
  });
  const avail = async (v: string) => (await db.query<{ available: boolean }>(`select available from variants where id=$1`, [v])).rows[0]!.available;
  it('delayed turns off only that supplier\'s items; undo restores only what it turned off', async () => {
    await call(OWNER, 'public.mark_supplier_delayed($1,true)', [sup]);
    expect([await avail(vMain), await avail(vOther), await avail(vLow)]).toEqual([false, true, false]);
    await call(OWNER, 'public.mark_supplier_delayed($1,false)', [sup]);
    expect([await avail(vMain), await avail(vOther), await avail(vLow)]).toEqual([true, true, false]); // vLow was already off: stays off
  });
  it('only the owner; writes nothing to orders', async () => {
    const before = (await db.query<{ c: string }>(`select count(*) c from orders`)).rows[0]!.c;
    await expect(call(BILLER, 'public.mark_supplier_delayed($1,true)', [sup])).rejects.toMatchObject(msg('not_allowed'));
    await call(OWNER, 'public.mark_supplier_delayed($1,true)', [sup]);
    await call(OWNER, 'public.mark_supplier_delayed($1,false)', [sup]);
    expect((await db.query<{ c: string }>(`select count(*) c from orders`)).rows[0]!.c).toBe(before);
  });
  it('stock_in adds stock with who and supplier; refuses zero and customers', async () => {
    const s0 = Number((await db.query<{ s: string }>(`select stock s from variants where id=$1`, [vMain])).rows[0]!.s);
    await call(PICKER, 'public.stock_in($1,$2::jsonb)', [sup, JSON.stringify([{ variant_id: vMain, qty: 12 }])]);
    expect(Number((await db.query<{ s: string }>(`select stock s from variants where id=$1`, [vMain])).rows[0]!.s)).toBe(s0 + 12);
    expect((await db.query(`select 1 from stock_moves where variant_id=$1 and kind='in' and supplier_id=$2 and by_user=$3`, [vMain, sup, PICKER])).rows).toHaveLength(1);
    await expect(call(PICKER, 'public.stock_in($1,$2::jsonb)', [sup, JSON.stringify([{ variant_id: vMain, qty: 0 }])])).rejects.toMatchObject(msg('bad_qty'));
    await expect(call(CUST, 'public.stock_in($1,$2::jsonb)', [sup, '[]'])).rejects.toMatchObject(msg('not_allowed'));
  });
});
