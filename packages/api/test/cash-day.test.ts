// M12.5 rider_cash_day (0025): what the owner sees on the tablet before counting the cash. PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `f2000000-0000-4000-8000-00000000000${n}`;
const [CUST, R1, R2, OWNER, BILLER] = [1, 2, 3, 4, 5].map(id) as [string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [R1]: 'rider', [R2]: 'rider', [OWNER]: 'owner', [BILLER]: 'billing' };
const DAY = '2027-01-05';
const msg = (m: string) => ({ message: expect.stringContaining(m) });

const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
type Row = { rider_id: string; name: string | null; delivered: number; open: number; upi: string; expected_cash: string; settled: { received: string; difference: string; note: string | null } | null };
const day = (sub: string, d = DAY) => as(sub, async () => (await db.query<{ r: Row[] }>(`select public.rider_cash_day($1::date) r`, [d])).rows[0]!.r);
const mk = async (rider: string, status: string, o: { upi?: number; cash?: number; day?: string } = {}) => {
  const a = (await db.query<{ id: string }>(`insert into addresses (user_id, village, km, zone) values ($1,'V',1,'A') returning id`, [CUST])).rows[0]!.id;
  await db.query(`insert into orders (user_id,address_id,status,est_total,final_total,rider_id,slot_day,slot_part,paid_upi,paid_cash) values ($1,$2,$3,500,500,$4,$5,'evening',$6,$7)`, [CUST, a, status, rider, o.day ?? DAY, o.upi ?? 0, o.cash ?? 0]);
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, R1, R2, OWNER, BILLER]) await db.query(`insert into auth.users (id, phone) values ($1,$2) on conflict do nothing`, [u, `+9198882${u.slice(-4)}`]);
  for (const u of [CUST, R1, R2, OWNER, BILLER]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], ROLE[u] + u.slice(-1)]);
  await mk(R1, 'delivered', { upi: 640 }); await mk(R1, 'delivered', { cash: 770 }); await mk(R1, 'delivered', { cash: 1260.5 }); await mk(R1, 'out');
  await mk(R2, 'delivered', { upi: 500 }); await mk(R2, 'returned');
  await mk(R2, 'delivered', { cash: 999, day: '2027-01-04' }); // another day
}, 120_000);

describe('rider_cash_day', () => {
  it('lists each rider with the day\'s delivered count, open stops, UPI and the cash the shop should receive', async () => {
    const r = await day(OWNER);
    const a = r.find((x) => x.rider_id === R1)!;
    expect(a).toMatchObject({ delivered: 3, open: 1 });
    expect(Number(a.upi)).toBe(640);
    expect(Number(a.expected_cash)).toBe(2030.5);
    const b = r.find((x) => x.rider_id === R2)!;
    expect(b).toMatchObject({ delivered: 1, open: 0 });
    expect(Number(b.expected_cash)).toBe(0); // the 999 was on another day
    expect(a.settled).toBeNull();
  });
  it('shows the settlement once the owner has settled it', async () => {
    await as(OWNER, async () => { await db.query(`select public.settle_cash($1, $2::date, 2000, 'Rs 30.50 short, rider paid petrol')`, [R1, DAY]); });
    const a = (await day(OWNER)).find((x) => x.rider_id === R1)!;
    expect(a.settled).toMatchObject({ note: 'Rs 30.50 short, rider paid petrol' });
    expect(Number(a.settled!.received)).toBe(2000);
    expect(Number(a.settled!.difference)).toBe(-30.5);
  });
  it('only the owner', async () => {
    await expect(day(BILLER)).rejects.toMatchObject(msg('not_allowed'));
    await expect(day(R1)).rejects.toMatchObject(msg('not_allowed'));
    await expect(day(CUST)).rejects.toMatchObject(msg('not_allowed'));
  });
  it('a day with no deliveries is an empty list', async () => {
    expect(await day(OWNER, '2030-01-01')).toEqual([]);
  });
});
