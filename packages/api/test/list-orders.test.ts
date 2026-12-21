// M11.3 / M11.4 / M11.5 / M11.6 database rules (0034). PGlite; the clock is passed to the internal _submit_list_order_at.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `fb000000-0000-4000-8000-00000000000${n}`;
const [CUST, OTHER, BILLER, PICKER, OWNER, BLOCKED] = [1, 2, 3, 4, 5, 6].map(id) as string[] as [string, string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [OTHER]: 'customer', [BLOCKED]: 'customer', [BILLER]: 'billing', [PICKER]: 'picker', [OWNER]: 'owner' };
const BEFORE = '2027-01-04T05:29:59Z'; // 10:59:59 IST
const AT = '2027-01-04T05:30:00Z'; //     11:00:00 IST
let A1 = '', A2 = '', AB = '';
type R = { order_id: number; slot_day: string; slot_part: string; repeat: boolean };
const claims = (sub: string) => db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
const paths = (u: string, n = 2, draft = 'd1') => Array.from({ length: n }, (_, i) => `${u}/${draft}/${i + 1}.jpg`);
async function submit(by: string, addr: string, p: string[], o: { now?: string; key?: string | null; trust?: boolean; note?: string | null; day?: string | null; part?: string | null } = {}): Promise<R> {
  await claims(by);
  return (await db.query<{ r: R }>(`select public._submit_list_order_at($1,$2::text[],$3,'call','cash',$4,$5::date,$6,$7,$8::timestamptz) r`,
    [addr, p, o.note ?? 'monthly list', o.trust ?? false, o.day ?? null, o.part ?? null, o.key ?? null, o.now ?? BEFORE])).rows[0]!.r;
}
const as = async <T>(sub: string, fn: () => Promise<T>) => { await claims(sub); await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); } };
const price = (by: string, o: number, bill: string, amount: number, items = 20, note: string | null = null, anyway = false) =>
  as(by, async () => (await db.query<{ r: { status: string; fee: number; places: number } }>(`select public.price_list_order($1,$2,$3,$4,$5,$6) r`, [o, bill, amount, items, note, anyway])).rows[0]!.r);
const approve = (by: string, o: number) => as(by, async () => (await db.query<{ r: { status: string } }>(`select public.approve_list_order($1) r`, [o])).rows[0]!.r);
const fails = (p: Promise<unknown>, msg: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(msg));
const row = async (o: number) => (await db.query<{ kind: string; status: string; slot_day: string; slot_part: string; trust_limit: string | null; final_total: string | null; fee: string | null; bill_no: string | null; shop_note: string | null; item_count: number | null }>(
  `select kind, status, slot_day::text, slot_part, trust_limit, final_total, fee, bill_no, shop_note, item_count from orders where id=$1`, [o])).rows[0]!;
const booked = async (day: string, part: string) => Number((await db.query<{ booked: number }>(`select booked from slots where day=$1 and part=$2`, [day, part])).rows[0]!.booked);
let seq = 0;
const listOrder = async (o: { trust?: boolean } = {}) => (await submit(CUST, A1, paths(CUST, 2, `d${++seq}`), { trust: o.trust, key: `k${seq}` })).order_id;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, OTHER, BILLER, PICKER, OWNER, BLOCKED]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944460${u.slice(-4)}`]);
  for (const u of [CUST, OTHER, BILLER, PICKER, OWNER, BLOCKED]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  await db.query(`update profiles set blocked = true where id = $1`, [BLOCKED]);
  const addr = async (u: string) => (await db.query<{ id: string }>(`insert into addresses (user_id,label,village,zone) values ($1,'home','Pudhur','A') returning id`, [u])).rows[0]!.id;
  [A1, A2, AB] = [await addr(CUST), await addr(OTHER), await addr(BLOCKED)] as [string, string, string];
  await db.exec(`update zones set min_order=300, fee=40, free_above=500 where code='A'`);
  await db.exec('delete from slots');
  await db.query(`select public.make_slots(7, '2027-01-04T05:00:00Z')`);
}, 120_000);

describe('submit_list_order (M11.3)', () => {
  it('10:59 IST goes to today evening, 11:00 to tomorrow morning', async () => {
    const a = await submit(CUST, A1, paths(CUST, 1, 'x1'), { now: BEFORE });
    expect([a.slot_day, a.slot_part]).toEqual(['2027-01-04', 'evening']);
    const b = await submit(CUST, A1, paths(CUST, 1, 'x2'), { now: AT });
    expect([b.slot_day, b.slot_part]).toEqual(['2027-01-05', 'morning']);
  });
  it('creates a list order waiting for the shop, with its photos and one slot place', async () => {
    const before = await booked('2027-01-04', 'evening');
    const r = await submit(CUST, A1, paths(CUST, 3, 'x3'), { note: 'rice, dal, oil' });
    expect(await row(r.order_id)).toMatchObject({ kind: 'list', status: 'list_received', trust_limit: null });
    expect(await booked('2027-01-04', 'evening')).toBe(before + 1);
    const ph = (await db.query<{ path: string; delete_after: string | null }>(`select path, delete_after::text from list_photos where order_id=$1 order by path`, [r.order_id])).rows;
    expect(ph.map((x) => x.path)).toEqual(paths(CUST, 3, 'x3'));
    expect(ph.every((x) => x.delete_after === null)).toBe(true);
    expect((await db.query<{ list_note: string; source: string }>(`select list_note, source from orders where id=$1`, [r.order_id])).rows[0]).toEqual({ list_note: 'rice, dal, oil', source: 'app' });
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='list_received' and by_user=$2`, [r.order_id, CUST])).rows).toHaveLength(1);
  });
  it('needs 1 to 5 photos, all in the customer\'s own folder', async () => {
    await fails(submit(CUST, A1, []), 'no_photos');
    await fails(submit(CUST, A1, paths(CUST, 6)), 'too_many_photos');
    await fails(submit(CUST, A1, paths(OTHER, 1)), 'bad_path');
  });
  it('"pack directly" stores the trust limit from settings', async () => {
    const r = await submit(CUST, A1, paths(CUST, 1, 'x4'), { trust: true });
    expect(Number((await row(r.order_id)).trust_limit)).toBe(3000);
  });
  it('the same key twice places one order', async () => {
    const a = await submit(CUST, A1, paths(CUST, 1, 'x5'), { key: 'same' });
    const b = await submit(CUST, A1, paths(CUST, 1, 'x5'), { key: 'same' });
    expect(b).toMatchObject({ order_id: a.order_id, repeat: true });
  });
  it('refuses a blocked customer and an address that is not theirs', async () => {
    await fails(submit(BLOCKED, AB, paths(BLOCKED, 1)), 'blocked');
    await fails(submit(CUST, A2, paths(CUST, 1)), 'bad_address');
  });
});

describe('price_list_order (M11.4)', () => {
  it('billing prices a waiting list: priced, with bill number, amount, item count, shop note and zone fee', async () => {
    const o = await listOrder();
    expect(await price(BILLER, o, 'L-1', 800, 20, 'two items swapped')).toMatchObject({ status: 'priced', fee: 40 });
    expect(await row(o)).toMatchObject({ status: 'priced', bill_no: 'L-1', shop_note: 'two items swapped', item_count: 20 });
    expect(Number((await row(o)).final_total)).toBe(800);
  });
  it('delivery is free from the list free-delivery amount in every zone', async () => {
    const o = await listOrder();
    expect((await price(OWNER, o, 'L-2', 1500)).fee).toBe(0);
    const p = await listOrder();
    expect((await price(OWNER, p, 'L-3', 1499.99)).fee).toBe(40);
  });
  it('only billing and owner, and only from list_received', async () => {
    const o = await listOrder();
    for (const u of [PICKER, CUST]) await fails(price(u, o, 'L-4', 800), 'not_allowed');
    await price(BILLER, o, 'L-4', 800);
    await fails(price(BILLER, o, 'L-5', 800), 'invalid_transition');
  });
  it('the bill number must be given and unique; the amount must be positive with 2 decimals', async () => {
    const o = await listOrder(); const q = await listOrder();
    await fails(price(BILLER, o, '  ', 800), 'bill_no_required');
    await fails(price(BILLER, o, 'L-6', 0), 'bad_amount');
    await fails(price(BILLER, o, 'L-6', 10.123), 'bad_amount');
    await price(BILLER, o, 'L-6', 800);
    await fails(price(BILLER, q, 'L-6', 800), 'bill_no_taken');
  });
  it('an item count must be at least 1', async () => {
    const o = await listOrder();
    await fails(price(BILLER, o, 'L-7', 800, 0), 'bad_item_count');
  });
  it('under the list minimum needs "send anyway" (D-009)', async () => {
    const o = await listOrder();
    await expect(price(BILLER, o, 'L-8', 450)).rejects.toSatisfy((e: { message: string; detail?: string }) => e.message.includes('below_list_min') && e.detail === '500');
    expect((await row(o)).status).toBe('list_received');
    expect(await price(BILLER, o, 'L-8', 450, 20, null, true)).toMatchObject({ status: 'priced' });
  });
  it('more than 40 lines takes a second slot place; 40 or fewer does not', async () => {
    const small = await listOrder(); const big = await listOrder();
    const slot = (o: number) => row(o).then((r) => [r.slot_day.slice(0, 10), r.slot_part] as const);
    const [d, pt] = await slot(small);
    const b0 = await booked(d, pt);
    expect((await price(BILLER, small, 'L-9', 800, 40)).places).toBe(1);
    expect(await booked(d, pt)).toBe(b0);
    const [d2, pt2] = await slot(big);
    const b1 = await booked(d2, pt2);
    expect((await price(BILLER, big, 'L-10', 800, 41)).places).toBe(2);
    expect(await booked(d2, pt2)).toBe(b1 + 1);
  });
  it('a trusting customer whose total is within the limit goes straight to placed; over the limit waits', async () => {
    const o = await listOrder({ trust: true }); const q = await listOrder({ trust: true }); const w = await listOrder();
    expect((await price(BILLER, o, 'L-11', 2999)).status).toBe('placed');
    expect((await price(BILLER, q, 'L-12', 3500)).status).toBe('priced');
    expect((await price(BILLER, w, 'L-13', 900)).status).toBe('priced');
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='placed'`, [o])).rows).toHaveLength(1);
  });
});

describe('approve_list_order (M11.5)', () => {
  it('the customer approves their own priced list and it becomes placed', async () => {
    const o = await listOrder(); await price(BILLER, o, 'A-1', 900);
    expect(await approve(CUST, o)).toMatchObject({ status: 'placed' });
    expect((await row(o)).status).toBe('placed');
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='placed' and by_user=$2`, [o, CUST])).rows).toHaveLength(1);
  });
  it('approving twice is harmless', async () => {
    const o = await listOrder(); await price(BILLER, o, 'A-2', 900);
    await approve(CUST, o);
    expect(await approve(CUST, o)).toMatchObject({ status: 'placed', repeat: true });
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='placed'`, [o])).rows).toHaveLength(1);
  });
  it('another customer cannot approve; a list not yet priced cannot be approved', async () => {
    const o = await listOrder();
    await fails(approve(CUST, o), 'not_priced');
    await price(BILLER, o, 'A-3', 900);
    await fails(approve(OTHER, o), 'not_allowed');
    await fails(approve(CUST, 999999), 'no_such_order');
  });
});

describe('list photos are kept 60 days after delivery (M11.7 data)', () => {
  it('delivered or cancelled sets delete_after to 60 days from today (IST); orders still waiting have none', async () => {
    const o = await listOrder(); const q = await listOrder();
    await db.query(`update orders set status='delivered' where id=$1`, [o]);
    await db.query(`update orders set status='cancelled' where id=$1`, [q]);
    const want = (await db.query<{ d: string }>(`select (public.ist_date() + 60)::text d`)).rows[0]!.d;
    for (const x of [o, q]) {
      const r = (await db.query<{ d: string | null }>(`select distinct delete_after::text d from list_photos where order_id=$1`, [x])).rows;
      expect(r).toEqual([{ d: want }]);
    }
  });
});

describe('save_monthly_list (M11.6)', () => {
  const save = (by: string, name: string, p: string[], note: string | null, day: number | null) =>
    as(by, async () => (await db.query<{ r: string }>(`select public.save_monthly_list($1,$2,$3,$4) r`, [name, p, note, day])).rows[0]!.r);
  it('saves the photos and note with a reminder day', async () => {
    const sid = await save(CUST, 'Monthly', paths(CUST, 2, 'saved1'), 'usual list', 1);
    const r = (await db.query<{ items: { paths: string[]; note: string }; remind_day: number; user_id: string }>(`select items, remind_day, user_id from saved_lists where id=$1`, [sid])).rows[0]!;
    expect(r).toMatchObject({ remind_day: 1, user_id: CUST });
    expect(r.items.paths).toEqual(paths(CUST, 2, 'saved1'));
    expect(r.items.note).toBe('usual list');
  });
  it('refuses another customer\'s folder, no photos, and a reminder day outside 1 to 28', async () => {
    await fails(save(CUST, 'x', paths(OTHER, 1), null, 1), 'bad_path');
    await fails(save(CUST, 'x', [], null, 1), 'no_photos');
    await fails(save(CUST, 'x', paths(CUST, 1), null, 29), 'bad_day');
  });
});
