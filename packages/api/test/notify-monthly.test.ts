// M13.4 (the part OQ-13 does not touch): the monthly list reminder, once per list per month (0041).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [U1, U2] = ['fa000000-0000-4000-8000-000000000001', 'fa000000-0000-4000-8000-000000000002'];
const queue = async (now: string) => (await db.query<{ n: number }>(`select public.queue_monthly_reminders($1::timestamptz) n`, [now])).rows[0]!.n;
const claim = async () => (await db.query<{ r: { kind: string; order: unknown; list_name?: string; recipients: { user_id: string; lang: string; role: string; tokens: string[] }[] }[] }>(`select public.notify_claim(50) r`)).rows[0]!.r;
let L1 = '', L2 = '';

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [U1, U2].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944465000${i}`]);
  await db.query(`update profiles set lang='en' where id=$1`, [U2]);
  await db.query(`insert into device_tokens (user_id, token) values ($1,'ExpoPushToken[m1]')`, [U1]);
  const mk = async (u: string, name: string, day: number | null) => (await db.query<{ id: string }>(`insert into saved_lists (user_id, name, items, remind_day) values ($1,$2,'{"paths":[],"note":null}',$3) returning id`, [u, name, day])).rows[0]!.id;
  L1 = await mk(U1, 'January list', 5);
  L2 = await mk(U2, 'Other', 6);
  await mk(U2, 'No reminder', null);
}, 120_000);

describe('queue_monthly_reminders (0041)', () => {
  it('queues only lists whose reminder day is today in IST', async () => {
    // 2027-02-04 20:00 UTC = 2027-02-05 01:30 IST: day 5 in India
    expect(await queue('2027-02-04T20:00:00Z')).toBe(1);
    const [c] = await claim();
    expect(c).toMatchObject({ kind: 'monthly_reminder', list_name: 'January list', order: null });
    expect(c!.recipients).toEqual([{ user_id: U1, role: 'customer', lang: 'ta', tokens: ['ExpoPushToken[m1]'] }]);
  });
  it('the same list is not queued twice in the same month, even if the job runs again', async () => {
    expect(await queue('2027-02-05T04:00:00Z')).toBe(0);
    expect(await claim()).toEqual([]);
  });
  it('it is queued again next month', async () => {
    expect(await queue('2027-03-05T04:00:00Z')).toBe(1);
    expect((await claim())).toHaveLength(1);
  });
  it('the other day\'s list is picked on its own day, in its own language', async () => {
    expect(await queue('2027-03-06T04:00:00Z')).toBe(1);
    const [c] = await claim();
    expect(c!.recipients[0]).toMatchObject({ user_id: U2, lang: 'en' });
    void L2;
  });
  it('a deleted list sends nothing', async () => {
    await db.query(`delete from saved_lists where id=$1`, [L1]);
    expect(await queue('2027-04-05T04:00:00Z')).toBe(0);
  });
  it('only the service role may run it', async () => {
    for (const role of ['anon', 'authenticated']) expect((await db.query<{ ok: boolean }>(`select has_function_privilege('${role}','public.queue_monthly_reminders(timestamptz)','execute') ok`)).rows[0]!.ok).toBe(false);
  });
});
