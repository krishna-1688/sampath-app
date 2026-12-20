// M9.1 board_day (0026). PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f3000000-0000-4000-8000-00000000000${n}`;
const [C1, C2, OWNER, BILLER, PICKER, RIDER] = [1, 2, 3, 4, 5, 6].map(id) as string[] as [string, string, string, string, string, string];
const ROLE: Record<string, string> = { [C1]: 'customer', [C2]: 'customer', [OWNER]: 'owner', [BILLER]: 'billing', [PICKER]: 'picker', [RIDER]: 'rider' };
const DAY = '2027-01-06';
const msg = (m: string) => ({ message: expect.stringContaining(m) });
type Board = { orders: { id: number; status: string; slot_part: string; kind: string; source: string; pay_mode: string; total: string; customer_name: string; village: string; items: number; first_order: boolean }[];
  slots: { part: string; capacity: number; booked: number; closed: boolean }[]; lists_waiting: { count: number; oldest_at: string | null } };

const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const board = (sub: string, d = DAY) => as(sub, async () => (await db.query<{ r: Board }>(`select public.board_day($1::date) r`, [d])).rows[0]!.r);
const mk = async (user: string, status: string, part: string, o: { kind?: string; source?: string; pay?: string; day?: string } = {}) => {
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'Melur',1,'A') returning id`, [user])).rows[0]!.id;
  const oid = (await db.query<{ id: number }>(`insert into orders (user_id,address_id,status,est_total,slot_day,slot_part,kind,source,pay_mode) values ($1,$2,$3,410,$4,$5,$6,$7,$8) returning id`,
    [user, a, status, o.day ?? DAY, part, o.kind ?? 'items', o.source ?? 'app', o.pay ?? 'cash'])).rows[0]!.id;
  const v = (await db.query<{ id: string }>(`select id from variants limit 2`)).rows;
  await db.query(`insert into order_items (order_id, variant_id, qty, price) values ($1,$2,2,10), ($1,$3,3,10)`, [oid, v[0]!.id, v[1]!.id]);
  return oid;
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [C1, C2, OWNER, BILLER, PICKER, RIDER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198883${u.slice(-4)}`]);
  for (const u of [C1, C2, OWNER, BILLER, PICKER, RIDER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  await db.query(`insert into slots (day, part, capacity, booked) values ($1,'morning',25,21), ($1,'evening',30,24) on conflict (day, part) do update set capacity=excluded.capacity, booked=excluded.booked`, [DAY]);
}, 120_000);

describe('board_day', () => {
  it('returns the day\'s orders with customer, village, item count, pay mode and badges data', async () => {
    const a = await mk(C1, 'placed', 'evening', { source: 'phone', kind: 'phone' });
    await mk(C1, 'billed', 'evening', { pay: 'upi' });
    await mk(C2, 'delivered', 'morning');
    await mk(C2, 'placed', 'evening', { day: '2027-01-07' }); // another day
    const b = await board(OWNER);
    expect(b.orders).toHaveLength(3);
    const first = b.orders.find((o) => o.id === a)!;
    expect(first).toMatchObject({ status: 'placed', slot_part: 'evening', kind: 'phone', source: 'phone', pay_mode: 'cash', customer_name: 'N1', village: 'Melur', items: 5 });
    expect(Number(first.total)).toBe(410);
  });
  it('marks a customer\'s first order only', async () => {
    const b = await board(OWNER);
    const c1 = b.orders.filter((o) => o.customer_name === 'N1').sort((x, y) => x.id - y.id);
    expect(c1[0]!.first_order).toBe(true);
    expect(c1[1]!.first_order).toBe(false);
  });
  it('returns the slot counters for the day', async () => {
    const b = await board(OWNER);
    expect(b.slots.find((s) => s.part === 'morning')).toMatchObject({ capacity: 25, booked: 21, closed: false });
    expect(b.slots.find((s) => s.part === 'evening')).toMatchObject({ capacity: 30, booked: 24 });
  });
  it('counts lists waiting for a price, with the oldest time', async () => {
    await mk(C2, 'list_received', 'evening', { kind: 'list' });
    const b = await board(BILLER);
    expect(b.lists_waiting.count).toBe(1);
    expect(b.lists_waiting.oldest_at).not.toBeNull();
  });
  it('staff only: owner, billing and picker; not rider or customer', async () => {
    await board(PICKER);
    await expect(board(RIDER)).rejects.toMatchObject(msg('not_allowed'));
    await expect(board(C1)).rejects.toMatchObject(msg('not_allowed'));
  });
});
