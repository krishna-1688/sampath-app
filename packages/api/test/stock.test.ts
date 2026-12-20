// M10.5 (0030): auto sold-out at low_at, back on stock in, counts, and the low-stock / flagged list. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f7000000-0000-4000-8000-00000000000${n}`;
const [CUST, PICKER, OWNER, BILLER, RIDER] = [1, 2, 3, 4, 5].map(id) as string[] as [string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [PICKER]: 'picker', [OWNER]: 'owner', [BILLER]: 'billing', [RIDER]: 'rider' };
const msg = (m: string) => ({ message: expect.stringContaining(m) });
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
let vs: string[] = [];
let supplier = 0;
const v = async (i: number) => (await db.query<{ stock: number | null; available: boolean }>(`select stock::float8 stock, available from variants where id=$1`, [vs[i]])).rows[0]!;
const move = (i: number, kind: string, qty: number) => db.query(`insert into stock_moves (variant_id, kind, qty, note) values ($1,$2,$3,'t')`, [vs[i], kind, qty]);
const stockIn = (sub: string, i: number, qty: number) => as(sub, async () => db.query(`select public.stock_in($1, $2::jsonb)`, [supplier, JSON.stringify([{ variant_id: vs[i], qty }])]));
const count = (sub: string, lines: unknown[]) => as(sub, async () => (await db.query<{ r: number }>(`select public.stock_count($1::jsonb) r`, [JSON.stringify(lines)])).rows[0]!.r);
type Row = { variant_id: string; stock: number | null; low: boolean; flagged: boolean; missing_7d: number; available: boolean; name_en: string };
const overview = (sub: string) => as(sub, async () => (await db.query<{ r: Row[] }>(`select public.stock_overview() r`)).rows[0]!.r);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, PICKER, OWNER, BILLER, RIDER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198887${u.slice(-4)}`]);
  for (const u of [CUST, PICKER, OWNER, BILLER, RIDER]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
  vs = (await db.query<{ id: string }>(`select id from variants order by id limit 6`)).rows.map((r) => r.id);
  supplier = (await db.query<{ id: number }>(`insert into suppliers (name) values ('S') returning id`)).rows[0]!.id;
  await db.query(`insert into product_suppliers (product_id, supplier_id, is_main) select product_id, $2, true from variants where id=$1 on conflict do nothing`, [vs[0], supplier]);
  await db.query(`update variants set stock = 10, low_at = 3, available = true, supplier_off = false where id = any($1::uuid[])`, [vs.slice(0, 5)]);
  await db.query(`update variants set stock = null, low_at = 3, available = true where id = $1`, [vs[5]]);
}, 120_000);

describe('auto sold-out', () => {
  it('stock falling to low_at turns the variant unavailable', async () => {
    await move(0, 'pick', 6); // 10 -> 4
    expect(await v(0)).toEqual({ stock: 4, available: true });
    await move(0, 'pick', 1); // 3 = low_at
    expect(await v(0)).toEqual({ stock: 3, available: false });
  });
  it('stock in above low_at makes it available again', async () => {
    await stockIn(PICKER, 0, 5);
    expect(await v(0)).toEqual({ stock: 8, available: true });
  });
  it('stock in that is still at or below low_at keeps it unavailable', async () => {
    await move(1, 'pick', 9); // 1
    expect((await v(1)).available).toBe(false);
    await stockIn(PICKER, 1, 1); // 2, still <= 3
    expect(await v(1)).toEqual({ stock: 2, available: false });
  });
  it('a delayed supplier keeps it hidden even with stock', async () => {
    await db.query(`update variants set supplier_off = true, available = false where id = $1`, [vs[0]]);
    await stockIn(OWNER, 0, 20);
    expect((await v(0)).available).toBe(false);
    await db.query(`update variants set supplier_off = false where id = $1`, [vs[0]]);
    await stockIn(OWNER, 0, 1);
    expect((await v(0)).available).toBe(true);
  });
  it('a plain stock move never switches on an item the rule did not hide', async () => {
    await db.query(`update variants set available = false where id = $1`, [vs[2]]);
    await move(2, 'in', 5); // 15
    expect((await v(2)).available).toBe(false);
  });
  it('a variant with no stock figure never auto-hides, and a pick does not make one up', async () => {
    await move(5, 'pick', 4);
    expect(await v(5)).toEqual({ stock: null, available: true });
  });
  it('a count sets the stock and applies the same rule both ways', async () => {
    await move(3, 'count', 2);
    expect(await v(3)).toEqual({ stock: 2, available: false });
    await move(3, 'count', 40);
    expect(await v(3)).toEqual({ stock: 40, available: true });
  });
});

describe('stock_count', () => {
  it('records counts for staff and returns how many lines', async () => {
    expect(await count(PICKER, [{ variant_id: vs[4], counted: 7 }, { variant_id: vs[3], counted: 41 }])).toBe(2);
    expect((await v(4)).stock).toBe(7);
    expect((await v(3)).stock).toBe(41);
    const kinds = (await db.query<{ kind: string }>(`select kind from stock_moves where variant_id=$1 order by id desc limit 1`, [vs[4]])).rows[0]!.kind;
    expect(kinds).toBe('count');
  });
  it('refuses negative or missing counts, customers and riders', async () => {
    await expect(count(OWNER, [{ variant_id: vs[4], counted: -1 }])).rejects.toMatchObject(msg('bad_qty'));
    await expect(count(OWNER, [{ variant_id: vs[4] }])).rejects.toMatchObject(msg('bad_qty'));
    await expect(count(OWNER, [])).rejects.toMatchObject(msg('bad_qty'));
    for (const u of [CUST, RIDER]) await expect(count(u, [{ variant_id: vs[4], counted: 1 }])).rejects.toMatchObject(msg('not_allowed'));
  });
});

describe('stock_overview', () => {
  const miss = async (i: number, daysAgo: number, status = 'missing') => {
    const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',1,'A') returning id`, [CUST])).rows[0]!.id;
    const o = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,slot_day,slot_part,created_at) values ($1,$2,'delivered',10,'2027-01-06','evening', now() - make_interval(days => $3)) returning id`, [CUST, a, daysAgo])).rows[0]!.id;
    await db.query(`insert into order_items (order_id, variant_id, qty, price, line_status, picked_qty) values ($1,$2,1,10,$3,0)`, [o, vs[i], status]);
  };
  it('lists low items with their figures', async () => {
    const r = await overview(BILLER);
    const low = r.find((x) => x.variant_id === vs[1])!;
    expect(low).toMatchObject({ stock: 2, low: true, available: false });
  });
  it('does not list healthy items', async () => {
    const r = await overview(BILLER);
    expect(r.find((x) => x.variant_id === vs[3])).toBeUndefined();
  });
  it('3 misses in 7 days flags an item without a recent count', async () => {
    for (const d of [1, 2, 3]) await miss(2, d);
    const r = await overview(OWNER);
    expect(r.find((x) => x.variant_id === vs[2])).toMatchObject({ missing_7d: 3, flagged: true });
  });
  it('misses older than 7 days do not count, and other out-of-stock outcomes do', async () => {
    for (const d of [1, 9, 10]) await miss(0, d);
    expect((await overview(OWNER)).find((x) => x.variant_id === vs[0])?.flagged ?? false).toBe(false);
    await miss(1, 1, 'swapped'); await miss(1, 2, 'waiting_customer'); await miss(1, 3, 'missing');
    expect((await overview(OWNER)).find((x) => x.variant_id === vs[1])).toMatchObject({ missing_7d: 3, flagged: true });
  });
  it('a count in the last 7 days clears the flag', async () => {
    await move(2, 'count', 25);
    expect((await overview(OWNER)).find((x) => x.variant_id === vs[2])?.flagged ?? false).toBe(false);
  });
  it('an untracked item that keeps missing is flagged too, so someone starts counting it', async () => {
    for (const d of [1, 2, 3]) await miss(5, d);
    expect((await overview(OWNER)).find((x) => x.variant_id === vs[5])).toMatchObject({ stock: null, flagged: true });
  });
  it('flagged items come first; customers and riders are refused', async () => {
    const r = await overview(OWNER);
    const firstUnflagged = r.findIndex((x) => !x.flagged);
    const lastFlagged = r.map((x) => x.flagged).lastIndexOf(true);
    if (firstUnflagged !== -1) expect(lastFlagged).toBeLessThan(firstUnflagged);
    for (const u of [CUST, RIDER]) await expect(overview(u)).rejects.toMatchObject(msg('not_allowed'));
  });
});
