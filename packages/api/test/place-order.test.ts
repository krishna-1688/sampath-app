// M7.4 / M7.5a / M7.5b in PGlite (pgTAP twins pending Docker). The clock is passed to the internal _place_order_at.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const U1 = 'b0000000-0000-4000-8000-000000000001';
const U2 = 'b0000000-0000-4000-8000-000000000002';
const UB = 'b0000000-0000-4000-8000-000000000003';
const BEFORE = '2027-01-04T07:29:59Z'; // 12:59:59 IST
const AT = '2027-01-04T07:30:00Z'; //     13:00:00 IST
let A1 = '', A2 = '', AB = '', rice = '', soldOut = '', hidden = '', big = '', oil = '';

const claims = (sub: string | null) => db.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub }) : '']);
type R = { order_id: number; slot_day: string; slot_part: string; total: number; fee: number; moved_from: { day: string; part: string } | null; repeat: boolean };
async function place(sub: string, addr: string, items: unknown[], opts: { missing?: string; pay?: string; day?: string | null; part?: string | null; key?: string | null; now?: string } = {}): Promise<R> {
  await claims(sub);
  const r = await db.query<{ r: R }>(`select public._place_order_at($1,$2::jsonb,$3,$4,$5::date,$6,$7,$8::timestamptz) r`,
    [addr, JSON.stringify(items), opts.missing ?? 'call', opts.pay ?? 'upi', opts.day ?? null, opts.part ?? null, opts.key ?? null, opts.now ?? BEFORE]);
  return r.rows[0]!.r;
}
const fails = (p: Promise<unknown>, msg: string, detail?: string) =>
  expect(p).rejects.toSatisfy((e: { message: string; detail?: string }) => e.message.includes(msg) && (detail === undefined || e.detail === detail));
const slotRow = async (day: string, part: string) => (await db.query<{ booked: number; capacity: number }>(`select booked, capacity from slots where day=$1 and part=$2`, [day, part])).rows[0]!;
const mk = async (name: string, price: number, mrp = price, over: Record<string, unknown> = {}) => {
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ($1,$1,$2) returning id`, [name, over.inDelivery ?? true])).rows[0]!.id;
  return (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,available,max_qty) values ($1,'1',$2,$3,$4,$5) returning id`,
    [p, mrp, price, over.available ?? true, over.max ?? 10])).rows[0]!.id;
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[U1, '+919444400001'], [U2, '+919444400002'], [UB, '+919444400003']]) {
    await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, ph]);
  }
  await db.query(`update profiles set blocked = true where id = $1`, [UB]);
  const addr = async (u: string) => (await db.query<{ id: string }>(`insert into addresses (user_id,label,zone) values ($1,'home','A') returning id`, [u])).rows[0]!.id;
  [A1, A2, AB] = [await addr(U1), await addr(U2), await addr(UB)] as [string, string, string];
  await db.exec(`update zones set min_order=300, fee=10, free_above=500 where code='A'`);
  rice = await mk('t-rice', 200, 220);
  oil = await mk('t-oil', 150);
  soldOut = await mk('t-gone', 100, 100, { available: false });
  hidden = await mk('t-hidden', 100, 100, { inDelivery: false });
  big = await mk('t-big', 1200, 1200, { max: 50 });
  await db.exec('delete from slots');
  await db.query(`select public.make_slots(7, '2027-01-04T05:00:00Z')`);
}, 120_000);

describe('place_order: pricing and validation (M7.5a)', () => {
  it('ignores prices sent by the phone and stores the database price', async () => {
    const r = await place(U1, A1, [{ variant_id: rice, qty: 2, price: 1 }, { variant_id: oil, qty: 1, price: 1 }], { key: 'k-price' });
    expect(Number(r.total)).toBe(550); // 400 + 150, free delivery above 500
    const items = (await db.query<{ price: string }>(`select price from order_items where order_id=$1 order by price`, [r.order_id])).rows.map((x) => Number(x.price));
    expect(items).toEqual([150, 200]);
  });
  it('merges duplicate variant lines', async () => {
    const r = await place(U2, A2, [{ variant_id: rice, qty: 1 }, { variant_id: rice, qty: 1 }, { variant_id: oil, qty: 1 }], { pay: 'upi' });
    expect((await db.query(`select 1 from order_items where order_id=$1`, [r.order_id])).rows).toHaveLength(2);
    expect(Number((await db.query<{ qty: number }>(`select qty from order_items where order_id=$1 and variant_id=$2`, [r.order_id, rice])).rows[0]!.qty)).toBe(2);
  });
  it('rejects an unavailable item and names it', async () => {
    await fails(place(U1, A1, [{ variant_id: soldOut, qty: 1 }, { variant_id: rice, qty: 2 }]), 'unavailable', soldOut);
  });
  it('rejects an item that is not in delivery', async () => {
    await fails(place(U1, A1, [{ variant_id: hidden, qty: 1 }, { variant_id: rice, qty: 2 }]), 'unavailable', hidden);
  });
  it('rejects a quantity above max_qty', async () => {
    await fails(place(U1, A1, [{ variant_id: rice, qty: 11 }]), 'max_qty', rice);
  });
  it('rejects an order below the zone minimum', async () => {
    await fails(place(U1, A1, [{ variant_id: oil, qty: 1 }]), 'below_min');
  });
  it("rejects another user's address", async () => {
    await fails(place(U1, A2, [{ variant_id: rice, qty: 2 }]), 'bad_address');
  });
  it('rejects a blocked user', async () => {
    await fails(place(UB, AB, [{ variant_id: rice, qty: 2 }]), 'blocked');
  });
  it('rejects empty and bad quantities', async () => {
    await fails(place(U1, A1, []), 'empty_cart');
    await fails(place(U1, A1, [{ variant_id: rice, qty: 0 }]), 'bad_qty');
  });
  it('rejects bad missing-rule and pay-mode values', async () => {
    await fails(place(U1, A1, [{ variant_id: rice, qty: 2 }], { missing: 'ignore' }), 'bad_missing_rule');
    await fails(place(U1, A1, [{ variant_id: rice, qty: 2 }], { pay: 'card' }), 'bad_pay_mode');
  });
  it('first cash order above 2000 needs a call; UPI and later orders are fine', async () => {
    const U3 = 'b0000000-0000-4000-8000-000000000004';
    await db.query(`insert into auth.users (id, phone) values ($1,'+919444400004')`, [U3]);
    const A3 = (await db.query<{ id: string }>(`insert into addresses (user_id,label,zone) values ($1,'h','A') returning id`, [U3])).rows[0]!.id;
    await fails(place(U3, A3, [{ variant_id: big, qty: 2 }], { pay: 'cash' }), 'first_order_call', '2000');
    await place(U3, A3, [{ variant_id: big, qty: 2 }], { pay: 'upi' });
    await place(U3, A3, [{ variant_id: big, qty: 2 }], { pay: 'cash' }); // not the first order any more
  });
  it('the app roles cannot call the clock-taking version', async () => {
    await db.exec('set role authenticated');
    try {
      await expect(db.query(`select public._place_order_at('${A1}','[]','call','upi',null,null,null,now())`)).rejects.toMatchObject({ code: '42501' });
    } finally { await db.exec('reset role'); }
  });
  it('a signed-in customer can use the public place_order', async () => {
    await claims(U1);
    await db.exec('set role authenticated');
    try {
      const r = await db.query<{ r: R }>(`select public.place_order($1,$2::jsonb,'call','upi') r`, [A1, JSON.stringify([{ variant_id: rice, qty: 2 }])]);
      expect(r.rows[0]!.r.order_id).toBeGreaterThan(0);
    } catch (e) {
      // outside the seeded week the clock-based slot may not exist: that is "no_slot", still proof the function ran
      expect((e as Error).message).toContain('no_slot');
    } finally { await db.exec('reset role'); }
  });
  it('signed out gets login_required', async () => {
    await claims(null);
    await expect(db.query(`select public._place_order_at($1,'[]','call','upi',null,null,null,now())`, [A1])).rejects.toMatchObject({ message: expect.stringContaining('login_required') });
  });
});

describe('place_order: slots, locking, events (M7.5b)', () => {
  it('12:59:59 IST -> today evening, no move', async () => {
    const r = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { now: BEFORE });
    expect([r.slot_day, r.slot_part, r.moved_from]).toEqual(['2027-01-04', 'evening', null]);
  });
  it('13:00:00 IST -> tomorrow morning', async () => {
    const r = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { now: AT });
    expect([r.slot_day, r.slot_part]).toEqual(['2027-01-05', 'morning']);
  });
  it('a later choice is honoured, an earlier-than-earliest choice is ignored', async () => {
    const later = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { day: '2027-01-06', part: 'morning' });
    expect([later.slot_day, later.slot_part]).toEqual(['2027-01-06', 'morning']);
    const earlier = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { day: '2027-01-03', part: 'morning' });
    expect([earlier.slot_day, earlier.slot_part]).toEqual(['2027-01-04', 'evening']);
  });
  it('a full slot moves the order to the next open one and says so', async () => {
    await db.exec(`update slots set booked = capacity where day='2027-01-04' and part='evening'`);
    const r = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { now: BEFORE });
    expect([r.slot_day, r.slot_part]).toEqual(['2027-01-05', 'morning']);
    expect(r.moved_from).toEqual({ day: '2027-01-04', part: 'evening' });
    await db.exec(`update slots set booked = 0 where day='2027-01-04' and part='evening'`);
  });
  it('a closed day is skipped', async () => {
    await db.exec(`update slots set closed = true where day='2027-01-05'`);
    const r = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { now: AT });
    expect([r.slot_day, r.slot_part]).toEqual(['2027-01-06', 'morning']);
    await db.exec(`update slots set closed = false where day='2027-01-05'`);
  });
  it('the last place goes to one order only and booked never exceeds capacity', async () => {
    await db.exec(`update slots set capacity = 1, booked = 0 where day='2027-01-07' and part='morning'`);
    const a = await place(U1, A1, [{ variant_id: rice, qty: 2 }], { day: '2027-01-07', part: 'morning' });
    const b = await place(U2, A2, [{ variant_id: rice, qty: 2 }], { day: '2027-01-07', part: 'morning' });
    expect([a.slot_day, a.slot_part]).toEqual(['2027-01-07', 'morning']);
    expect([b.slot_day, b.slot_part]).not.toEqual(['2027-01-07', 'morning']);
    expect(b.moved_from).toEqual({ day: '2027-01-07', part: 'morning' });
    const s = await slotRow('2027-01-07', 'morning');
    expect(s.booked).toBeLessThanOrEqual(s.capacity);
    const over = await db.query(`select 1 from slots where booked > capacity`);
    expect(over.rows).toHaveLength(0);
  });
  it('writes the order, items and a placed event with by_user', async () => {
    const r = await place(U2, A2, [{ variant_id: rice, qty: 2 }]);
    const ev = (await db.query<{ status: string; by_user: string }>(`select status, by_user from order_events where order_id=$1`, [r.order_id])).rows;
    expect(ev).toEqual([{ status: 'placed', by_user: U2 }]);
    const o = (await db.query<{ status: string; kind: string }>(`select status, kind from orders where id=$1`, [r.order_id])).rows[0];
    expect(o).toEqual({ status: 'placed', kind: 'items' });
  });
  it('the same idempotency key returns the same order and books one place', async () => {
    const before = (await slotRow('2027-01-04', 'evening')).booked;
    const a = await place(U2, A2, [{ variant_id: rice, qty: 2 }], { key: 'same-key' });
    const b = await place(U2, A2, [{ variant_id: rice, qty: 2 }], { key: 'same-key' });
    expect(b.order_id).toBe(a.order_id);
    expect(b.repeat).toBe(true);
    expect((await slotRow('2027-01-04', 'evening')).booked).toBe(before + 1);
  });
});

describe('available_slots (M7.4)', () => {
  const list = async (kind: string, now: string) =>
    (await db.query<{ r: { day: string; part: string; left: number; full: boolean; closed: boolean; earliest: boolean }[] }>(`select public.available_slots($1, $2::timestamptz) r`, [kind, now])).rows[0]!.r;
  it('12:59 IST: today evening is the earliest; 13:00: tomorrow morning', async () => {
    expect((await list('cart', BEFORE))[0]).toMatchObject({ day: '2027-01-04', part: 'evening', earliest: true });
    expect((await list('cart', AT))[0]).toMatchObject({ day: '2027-01-05', part: 'morning', earliest: true });
  });
  it('list orders use the 11:00 cutoff', async () => {
    expect((await list('list', '2027-01-04T05:29:00Z'))[0]).toMatchObject({ day: '2027-01-04', part: 'evening' }); // 10:59 IST
    expect((await list('list', '2027-01-04T05:31:00Z'))[0]).toMatchObject({ day: '2027-01-05', part: 'morning' }); // 11:01 IST
    expect((await list('cart', '2027-01-04T05:31:00Z'))[0]).toMatchObject({ day: '2027-01-04', part: 'evening' }); // carts still have until 1 PM
  });
  it('shows places left and marks full and closed slots', async () => {
    await db.exec(`update slots set booked = capacity where day='2027-01-04' and part='evening'; update slots set closed = true where day='2027-01-05' and part='morning'`);
    const l = await list('cart', BEFORE);
    expect(l[0]).toMatchObject({ full: true, left: 0 });
    expect(l[1]).toMatchObject({ closed: true });
    await db.exec(`update slots set booked = 0 where day='2027-01-04' and part='evening'; update slots set closed = false where day='2027-01-05' and part='morning'`);
  });
});
