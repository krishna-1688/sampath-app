// M7.3 in PGlite (pgTAP twin pending Docker).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const OWN = 'a0000000-0000-4000-8000-000000000005';
const CUST = 'a0000000-0000-4000-8000-000000000001';
const make = async (iso: string, days = 7) => Number((await db.query<{ n: number }>(`select public.make_slots($1, $2::timestamptz) n`, [days, iso])).rows[0]!.n);
const count = async () => Number((await db.query<{ c: string }>(`select count(*) c from slots`)).rows[0]!.c);
async function as<T>(sub: string, role: string, fn: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: role })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
}
beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.exec('delete from slots');
}, 120_000);

describe('make_slots', () => {
  it('creates morning and evening for 7 days, capacities from settings', async () => {
    expect(await make('2027-01-03T06:00:00Z')).toBe(14);
    const r = await db.query<{ part: string; capacity: number }>(`select distinct part, capacity from slots order by part`);
    expect(r.rows).toEqual([{ part: 'evening', capacity: 30 }, { part: 'morning', capacity: 25 }]);
  });
  it('running twice creates no duplicates', async () => {
    const before = await count();
    expect(await make('2027-01-03T06:00:00Z')).toBe(0);
    expect(await count()).toBe(before);
  });
  it('the job at 18:35 UTC creates the right IST dates', async () => {
    await db.exec('delete from slots');
    await make('2027-01-03T18:35:00Z', 1); // 00:05 IST on 4 Jan
    const r = await db.query<{ day: string }>(`select distinct day::text from slots`);
    expect(r.rows).toEqual([{ day: '2027-01-04' }]);
  });
  it('capacity comes from settings, not code', async () => {
    await db.exec(`delete from slots; update settings set value='40' where key='slot_capacity_morning'`);
    await make('2027-01-03T06:00:00Z', 1);
    expect((await db.query<{ capacity: number }>(`select capacity from slots where part='morning'`)).rows[0]!.capacity).toBe(40);
    await db.exec(`update settings set value='25' where key='slot_capacity_morning'`);
  });
  it('a closed day creates closed rows', async () => {
    await db.exec(`delete from slots; insert into closed_days values ('2027-01-05','holiday')`);
    await make('2027-01-03T06:00:00Z', 4);
    const r = await db.query<{ closed: boolean }>(`select closed from slots where day='2027-01-05'`);
    expect(r.rows.every((x) => x.closed)).toBe(true);
    expect((await db.query(`select 1 from slots where day='2027-01-04' and closed`)).rows).toHaveLength(0);
  });
});

describe('owner edits', () => {
  it('owner can change capacity but not below booked', async () => {
    await db.exec(`update slots set booked = 10 where day='2027-01-04' and part='morning'`);
    await as(OWN, 'owner', async () => {
      await db.query(`select public.set_slot_capacity('2027-01-04','morning',12)`);
      await expect(db.query(`select public.set_slot_capacity('2027-01-04','morning',9)`)).rejects.toMatchObject({ code: '23514' });
    });
    expect((await db.query<{ capacity: number }>(`select capacity from slots where day='2027-01-04' and part='morning'`)).rows[0]!.capacity).toBe(12);
  });
  it('a customer cannot edit capacity or close a day', async () => {
    await as(CUST, 'customer', async () => {
      await expect(db.query(`select public.set_slot_capacity('2027-01-04','morning',99)`)).rejects.toMatchObject({ code: '42501' });
      await expect(db.query(`select public.set_day_closed('2027-01-04', true)`)).rejects.toMatchObject({ code: '42501' });
    });
  });
  it('closing and reopening a day updates the slot rows', async () => {
    await as(OWN, 'owner', async () => { await db.query(`select public.set_day_closed('2027-01-06', true, 'x')`); });
    expect((await db.query(`select 1 from slots where day='2027-01-06' and closed`)).rows.length).toBeGreaterThan(0);
    await as(OWN, 'owner', async () => { await db.query(`select public.set_day_closed('2027-01-06', false)`); });
    expect((await db.query(`select 1 from slots where day='2027-01-06' and closed`)).rows).toHaveLength(0);
  });
});
