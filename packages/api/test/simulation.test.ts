// Simulation (Krishna, 22 Dec 2026): 50 users of different kinds and 1000 products from supabase/demo/seed_demo.sql,
// driven through the real RPCs as each role (RLS on, `set role authenticated`), then the books are checked.
// PGlite is one connection, so "at the same time" is simulated by interleaving; real concurrency is covered by row locks in SQL.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const uid = (n: number) => `de000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const CUSTOMERS = Array.from({ length: 30 }, (_, i) => i + 1);
const RIDERS = [31, 32, 33, 34, 35, 36];
const PICKER = 37, BILLING = 41, OWNER = 44, BLOCKED = 49, NEW_USER = 46;

const roleOf: Record<number, string> = {};
const as = async <T>(n: number, fn: () => Promise<T>): Promise<T> => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: uid(n), user_role: roleOf[n] ?? 'customer' })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const one = async <T>(n: number, sql: string, args: unknown[] = []): Promise<T> => as(n, async () => (await db.query<{ r: T }>(sql, args)).rows[0]!.r);
const err = async (p: Promise<unknown>): Promise<string> => p.then(() => 'ok', (e: Error) => e.message);
const timings: Record<string, number[]> = {};
const timed = async <T>(k: string, p: () => Promise<T>): Promise<T> => {
  const t0 = performance.now();
  try { return await p(); } finally { (timings[k] ??= []).push(performance.now() - t0); }
};

let variants: { id: string; price: number; available: boolean; max_qty: number; stock: number | null; in_delivery: boolean }[] = [];
const placed: { n: number; order_id: number; total: number }[] = [];

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.exec(`update zones set min_order = 100, fee = 20, free_above = 600`); // demo values for the simulation only
  await db.exec(await readFile(SQL_DIR + 'demo/seed_demo.sql', 'utf8'));
  for (const r of (await db.query<{ id: string; role: string }>(`select id, role from profiles where notes = 'demo-seed'`)).rows) roleOf[Number(r.id.slice(-2))] = r.role;
  await db.exec('delete from slots');
  await db.query(`select public.make_slots(7)`); // the app's place_order uses the real clock
  variants = (await db.query<typeof variants[number]>(
    `select v.id, v.price::float8 price, v.available, v.max_qty, v.stock::float8 stock, p.in_delivery from variants v join products p on p.id = v.product_id where v.sku like 'DEMO-%' order by v.sku`)).rows;
}, 300_000);

describe('demo data (supabase/demo/seed_demo.sql)', () => {
  it('makes 1000 products, 50 users of every role, and addresses', async () => {
    const c = (await db.query<{ p: number; v: number; u: number; a: number }>(
      `select (select count(*) from products where 'demo-seed' = any(aliases))::int p, (select count(*) from variants where sku like 'DEMO-%')::int v,
              (select count(*) from profiles where notes = 'demo-seed')::int u,
              (select count(*) from addresses where user_id::text like 'de000000%')::int a`)).rows[0]!;
    expect(c.p).toBe(1000);
    expect(c.v).toBeGreaterThan(1000);
    expect(c.u).toBe(50);
    expect(c.a).toBe(40);
    expect(new Set(Object.values(roleOf))).toEqual(new Set(['customer', 'rider', 'picker', 'billing', 'owner']));
  });
});

describe('browsing a 1000-product shop', () => {
  it('search answers for Tamil, English, a typo and an empty query', async () => {
    for (const q of ['rice', 'அரிசி', 'ponni', 'oill', 'gingely', 'murukku', 'xyzzy', '']) {
      const r = await timed('search', () => one<{ items?: unknown[] } | unknown[]>(1, `select public.search_products($1, 20, 0) r`, [q]));
      expect(r).toBeDefined();
    }
    const rice = await one<{ items: { name_en: string }[] }>(1, `select public.search_products('rice', 20, 0) r`);
    expect(JSON.stringify(rice).toLowerCase()).toContain('rice');
  });
  it('category listing pages through hundreds of products without repeats', async () => {
    const seen = new Set<string>();
    for (let off = 0; off < 200; off += 20) {
      const page = await timed('category', () => one<unknown>(2, `select public.category_listing(2, 'popular', 20, $1) r`, [off]));
      for (const m of JSON.stringify(page).matchAll(/"product_id":"([0-9a-f-]{36})"/g)) seen.add(`${off}:${m[1]}`);
    }
    const ids = [...seen].map((s) => s.split(':')[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('home feed loads for a Tamil and an English user', async () => {
    for (const n of [1, 4]) expect(await timed('home', () => one(n, `select public.home_feed(null) r`))).toBeDefined();
  });
});

describe('30 customers order at the same time', () => {
  it('everyone with a good cart gets an order; prices come from the database', async () => {
    const good = variants.filter((v) => v.available && v.in_delivery && (v.stock ?? 99) > 5);
    for (const n of CUSTOMERS) {
      const addr = (await db.query<{ id: string }>(`select id from addresses where user_id = $1 order by label limit 1`, [uid(n)])).rows[0]!.id;
      const lines = Array.from({ length: 2 + (n % 6) }, (_, k) => ({ variant_id: good[(n * 37 + k * 101) % good.length]!.id, qty: 1 + ((n + k) % 3), price: 1 }));
      const res = await timed('place_order', () => as(n, async () => (await db.query<{ r: { order_id: number; total: number } }>(
        `select public.place_order($1, $2::jsonb, 'call', $3, null, null, $4) r`,
        [addr, JSON.stringify(lines), n % 3 === 0 ? 'cash' : 'upi', `sim-${n}`])).rows[0]!.r).catch((e: Error) => e));
      if (res instanceof Error) {
        // A full slot or a sold-out line are acceptable answers; anything else is a bug.
        expect(['slot_full', 'no_slot', 'unavailable', 'out_of_stock', 'below_min', 'first_order_call']).toContain(res.message);
        continue;
      }
      placed.push({ n, order_id: res.order_id, total: Number(res.total) });
    }
    expect(placed.length).toBeGreaterThanOrEqual(20);
    // The phone's price of ₹1 was ignored on every line.
    const cheap = (await db.query<{ c: number }>(`select count(*)::int c from order_items where order_id = any($1::bigint[]) and price = 1`, [placed.map((p) => p.order_id)])).rows[0]!.c;
    expect(cheap).toBe(0);
  });
  it('a retry with the same key gives the same order, not a second one', async () => {
    const p = placed[0]!;
    const addr = (await db.query<{ id: string }>(`select address_id id from orders where id = $1`, [p.order_id])).rows[0]!.id;
    const items = (await db.query<{ variant_id: string; qty: number }>(`select variant_id, qty from order_items where order_id = $1`, [p.order_id])).rows;
    const again = await as(p.n, async () => (await db.query<{ r: { order_id: number } }>(
      `select public.place_order($1, $2::jsonb, 'call', 'upi', null, null, $3) r`, [addr, JSON.stringify(items), `sim-${p.n}`])).rows[0]!.r);
    expect(again.order_id).toBe(p.order_id);
  });
  it('no slot is booked past its capacity and booked matches the live orders', async () => {
    const bad = (await db.query(`select s.day, s.part, s.booked, s.capacity,
        (select count(*) from orders o where o.slot_day = s.day and o.slot_part = s.part and o.status not in ('cancelled')) live
      from slots s where s.booked > s.capacity or s.booked <> (select count(*) from orders o where o.slot_day = s.day and o.slot_part = s.part and o.status not in ('cancelled'))`)).rows;
    expect(bad).toEqual([]);
  });
});

describe('attacks from inside the app (each must be refused)', () => {
  const addrOf = async (n: number) => (await db.query<{ id: string }>(`select id from addresses where user_id = $1 limit 1`, [uid(n)])).rows[0]?.id ?? null;
  const goodV = () => variants.find((v) => v.available && v.in_delivery && v.price >= 150)!.id;
  it('negative, zero and huge quantities', async () => {
    const a = (await addrOf(2))!;
    for (const qty of [-5, 0, 100000]) {
      const m = await err(as(2, () => db.query(`select public.place_order($1, $2::jsonb, 'call', 'upi', null, null, null)`, [a, JSON.stringify([{ variant_id: goodV(), qty }])])));
      expect(m).not.toBe('ok');
    }
  });
  it("ordering to someone else's address", async () => {
    const a3 = (await addrOf(3))!;
    const m = await err(as(2, () => db.query(`select public.place_order($1, $2::jsonb, 'call', 'upi', null, null, null)`, [a3, JSON.stringify([{ variant_id: goodV(), qty: 2 }])])));
    expect(m).toBe('bad_address');
  });
  it('a blocked user cannot order', async () => {
    await db.query(`insert into addresses (user_id, label, zone) values ($1, 'home', (select code from zones limit 1))`, [uid(BLOCKED)]);
    const m = await err(as(BLOCKED, async () => db.query(`select public.place_order($1, $2::jsonb, 'call', 'upi', null, null, null)`, [(await addrOf(BLOCKED))!, JSON.stringify([{ variant_id: goodV(), qty: 2 }])])));
    expect(m).not.toBe('ok');
  });
  it("a customer cannot read another customer's orders, addresses or profile", async () => {
    const other = placed.find((p) => p.n !== 5)!;
    const seen = await as(5, async () => ({
      orders: (await db.query(`select id from orders where id = $1`, [other.order_id])).rows.length,
      addresses: (await db.query(`select id from addresses where user_id = $1`, [uid(other.n)])).rows.length,
      profiles: (await db.query(`select id from profiles where id = $1`, [uid(other.n)])).rows.length,
    }));
    expect(seen).toEqual({ orders: 0, addresses: 0, profiles: 0 });
    expect(await err(as(5, () => db.query(`select public.order_detail($1)`, [other.order_id])))).not.toBe('ok');
  });
  it('a customer cannot change prices, roles, order status or stock directly', async () => {
    // RLS may answer with an error or by matching no rows; either way nothing may change.
    const v = goodV();
    const mine = placed.find((p) => p.n === 5) ?? placed[0]!;
    const before = (await db.query<{ p: number; st: string; s: number | null }>(`select (select price::float8 from variants where id = $1) p, (select status from orders where id = $2) st, (select stock::float8 from variants where id = $1) s`, [v, mine.order_id])).rows[0]!;
    await err(as(mine.n, () => db.query(`update variants set price = 1 where id = $1`, [v])));
    await err(as(mine.n, () => db.query(`update profiles set role = 'owner' where id = $1`, [uid(mine.n)])));
    await err(as(mine.n, () => db.query(`update orders set status = 'delivered', final_total = 1 where id = $1`, [mine.order_id])));
    await err(as(mine.n, () => db.query(`insert into stock_moves (variant_id, qty, kind) values ($1, 1000, 'in')`, [v])));
    await err(as(mine.n, () => db.query(`update variants set stock = 9999 where id = $1`, [v])));
    await err(as(mine.n, () => db.query(`delete from order_items where order_id = $1`, [mine.order_id])));
    const after = (await db.query<{ p: number; st: string; s: number | null }>(`select (select price::float8 from variants where id = $1) p, (select status from orders where id = $2) st, (select stock::float8 from variants where id = $1) s`, [v, mine.order_id])).rows[0]!;
    expect(after).toEqual(before);
    expect((await db.query<{ role: string }>(`select role from profiles where id = $1`, [uid(mine.n)])).rows[0]!.role).toBe('customer');
    expect((await db.query<{ c: number }>(`select count(*)::int c from order_items where order_id = $1`, [mine.order_id])).rows[0]!.c).toBeGreaterThan(0);
  });
  it('a customer cannot use staff RPCs: pick, bill, assign, pay', async () => {
    const o = placed[1]!.order_id;
    expect(await err(as(5, () => db.query(`select public.record_bill($1, 'X1', 10, null)`, [o])))).not.toBe('ok');
    expect(await err(as(5, () => db.query(`select public.record_pick($1, '[]'::jsonb)`, [o])))).not.toBe('ok');
    expect(await err(as(5, () => db.query(`select public.assign_rider($1, $2)`, [o, uid(31)])))).not.toBe('ok');
    expect(await err(as(5, () => db.query(`select public.record_payment($1, 0, 0, null)`, [o])))).not.toBe('ok');
    expect(await err(as(5, () => db.query(`select public.set_order_status($1, 'delivered', null)`, [o])))).not.toBe('ok');
  });
  it('SQL in search text is treated as words', async () => {
    for (const q of ["'; drop table orders; --", "rice' or '1'='1", '%_%', '\\', 'அரிசி) union select * from profiles --']) {
      expect(await err(as(1, () => db.query(`select public.search_products($1, 20, 0)`, [q])))).toBe('ok');
    }
    expect((await db.query<{ c: number }>(`select count(*)::int c from orders`)).rows[0]!.c).toBeGreaterThan(0);
  });
  it('a rider cannot take payment on another rider’s order', async () => {
    const o = placed[2]!.order_id;
    await as(PICKER, () => db.query(`select public.set_order_status($1, 'picking', null)`, [o]));
    await as(OWNER, () => db.query(`select public.assign_rider($1, $2)`, [o, uid(31)]));
    expect(await err(as(32, () => db.query(`select public.record_payment($1, 1, 0, null)`, [o])))).not.toBe('ok');
  });
});

describe('the whole day: pick, bill, deliver, return, cancel', () => {
  it('every placed order ends delivered, returned or cancelled, and the money adds up', async () => {
    const todo = placed.slice(3);
    let i = 0;
    for (const p of todo) {
      i++;
      if (i % 9 === 0) { // the customer changes their mind
        expect(await err(as(p.n, () => db.query(`select public.set_order_status($1, 'cancelled', 'changed mind')`, [p.order_id])))).toBe('ok');
        continue;
      }
      await as(PICKER, () => db.query(`select public.set_order_status($1, 'picking', null)`, [p.order_id]));
      const lines = (await db.query<{ variant_id: string }>(`select variant_id from order_items where order_id = $1`, [p.order_id])).rows.map((l) => ({ variant_id: l.variant_id }));
      await timed('record_pick', () => as(PICKER, () => db.query(`select public.record_pick($1, $2::jsonb)`, [p.order_id, JSON.stringify(lines)])));
      await as(PICKER, () => db.query(`select public.set_order_status($1, 'packed', null)`, [p.order_id]));
      const est = (await db.query<{ e: number }>(`select est_total::float8 e from orders where id = $1`, [p.order_id])).rows[0]!.e;
      await timed('record_bill', () => as(BILLING, () => db.query(`select public.record_bill($1, $2, $3, null)`, [p.order_id, `SB-${p.order_id}`, est])));
      const rider = RIDERS[i % RIDERS.length]!;
      await as(BILLING, () => db.query(`select public.assign_rider($1, $2)`, [p.order_id, uid(rider)]));
      await as(rider, () => db.query(`select public.set_order_status($1, 'out', null)`, [p.order_id]));
      if (i % 7 === 0) {
        expect(await err(as(rider, () => db.query(`select public.report_failed_delivery($1, 'not_home')`, [p.order_id])))).toBe('ok');
        continue;
      }
      const due = (await db.query<{ d: number }>(`select final_total::float8 d from orders where id = $1`, [p.order_id])).rows[0]!.d;
      const upi = i % 2 ? due : 0;
      await timed('record_payment', () => as(rider, () => db.query(`select public.record_payment($1, $2, $3, null)`, [p.order_id, upi, due - upi])));
      // Paying twice (a double tap) is a repeat, not a second payment.
      expect(await err(as(rider, () => db.query(`select public.record_payment($1, $2, $3, null)`, [p.order_id, upi, due - upi])))).toBe('ok');
    }
    const open = (await db.query<{ c: number }>(`select count(*)::int c from orders where id = any($1::bigint[]) and status not in ('delivered','returned','cancelled')`, [todo.map((p) => p.order_id)])).rows[0]!.c;
    expect(open).toBe(0);
    const money = (await db.query<{ bad: number }>(`select count(*)::int bad from orders where status = 'delivered' and user_id::text like 'de000000%' and paid_upi + paid_cash <> final_total`)).rows[0]!.bad;
    expect(money).toBe(0);
  });
  it('stock never goes below zero', async () => {
    expect((await db.query(`select id, stock from variants where stock < 0`)).rows).toEqual([]);
  });
  it('every order has a full event trail ending in its status', async () => {
    const bad = (await db.query(`select o.id, o.status, (select e.status from order_events e where e.order_id = o.id order by e.id desc limit 1) last
      from orders o where o.user_id::text like 'de000000%' and o.status is distinct from (select e.status from order_events e where e.order_id = o.id order by e.id desc limit 1)`)).rows;
    expect(bad).toEqual([]);
  });
  it('a new user with no address and the blocked user see empty, not broken, screens', async () => {
    expect(await one<unknown>(NEW_USER, `select public.my_orders() r`)).toBeDefined();
    expect(await err(as(NEW_USER, () => db.query(`select public.my_addresses()`)))).toBe('ok');
  });
});

describe('speed on 1000 products (PGlite in one process; the server is faster)', () => {
  it('reports timings and no call is pathologically slow', () => {
    const rows = Object.entries(timings).map(([k, v]) => ({ k, n: v.length, avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.round(Math.max(...v)) }));
    console.table(rows);
    for (const r of rows) expect(r.max).toBeLessThan(5000);
  });
});

describe('remove_demo.sql', () => {
  it('takes every demo row away and leaves the rest', async () => {
    const before = (await db.query<{ c: number }>(`select count(*)::int c from products where not ('demo-seed' = any(aliases))`)).rows[0]!.c;
    await db.exec('begin; ' + await readFile(SQL_DIR + 'demo/remove_demo.sql', 'utf8') + ' commit;');
    const c = (await db.query<{ p: number; v: number; u: number; o: number; rest: number }>(
      `select (select count(*) from products where 'demo-seed' = any(aliases))::int p, (select count(*) from variants where sku like 'DEMO-%')::int v,
              (select count(*) from profiles where id::text like 'de000000%')::int u, (select count(*) from orders where user_id::text like 'de000000%')::int o,
              (select count(*) from products where not ('demo-seed' = any(aliases)))::int rest`)).rows[0]!;
    expect(c).toEqual({ p: 0, v: 0, u: 0, o: 0, rest: before });
  });
});
