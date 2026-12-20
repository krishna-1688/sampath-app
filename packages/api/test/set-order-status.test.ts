// M8.1 in PGlite (pgTAP twin pending Docker). Walks the shared transition table, so SQL and TypeScript cannot drift.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { STATUSES, ROLES, canTransition } from '@sampath/shared';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const CUST = 'c0000000-0000-4000-8000-000000000001';
const OTHER = 'c0000000-0000-4000-8000-000000000002';
const RIDER = 'c0000000-0000-4000-8000-000000000003';
const STAFF = 'c0000000-0000-4000-8000-000000000004';
let n = 0;

async function newOrder(status: string, opts: { rider?: string | null; slot?: boolean } = {}): Promise<number> {
  const slot = opts.slot ? `'2027-02-01','evening'` : 'null,null';
  return (await db.query<{ id: number }>(`insert into orders (user_id,status,rider_id,slot_day,slot_part) values ($1,$2,$3,${slot}) returning id`, [CUST, status, opts.rider ?? null])).rows[0]!.id;
}
const callAs = async (sub: string, role: string, id: number, to: string, reason: string | null = null) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: role })]);
  await db.exec('set role authenticated');
  try { return (await db.query<{ s: string }>(`select public.set_order_status($1,$2,$3) s`, [id, to, reason])).rows[0]!.s; } finally { await db.exec('reset role'); }
};
const idOf: Record<string, string> = { customer: CUST, picker: STAFF, billing: STAFF, owner: STAFF, rider: RIDER };

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[CUST, '+919555500001'], [OTHER, '+919555500002'], [RIDER, '+919555500003'], [STAFF, '+919555500004']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, ph]);
}, 120_000);

describe('set_order_status matches the shared transition table', () => {
  it('every pair, for every role: allowed pairs pass, all others fail with invalid_transition', async () => {
    for (const from of STATUSES) for (const to of STATUSES) for (const role of ROLES) {
      if (from === to) continue;
      const id = await newOrder(from, { rider: role === 'rider' ? RIDER : null });
      const allowed = canTransition(from, to, role);
      const call = callAs(idOf[role]!, role, id, to, 'because');
      if (allowed) await expect(call, `${role}: ${from}->${to}`).resolves.toBe(to);
      else await expect(call, `${role}: ${from}->${to}`).rejects.toMatchObject({ message: expect.stringMatching(/invalid_transition|not_allowed|not_your_order/) });
      n++;
    }
    expect(n).toBeGreaterThan(400);
  }, 120_000);
});

describe('rules around the table', () => {
  it('a repeated call with the same status is a no-op and returns it', async () => {
    const id = await newOrder('packed');
    expect(await callAs(STAFF, 'billing', id, 'packed')).toBe('packed');
    expect((await db.query(`select 1 from order_events where order_id=$1`, [id])).rows).toHaveLength(0);
  });
  it('reason is required for cancelled and returned', async () => {
    await expect(callAs(CUST, 'customer', await newOrder('placed'), 'cancelled')).rejects.toMatchObject({ message: expect.stringContaining('reason_required') });
    await expect(callAs(RIDER, 'rider', await newOrder('out', { rider: RIDER }), 'returned', '  ')).rejects.toMatchObject({ message: expect.stringContaining('reason_required') });
    expect(await callAs(CUST, 'customer', await newOrder('placed'), 'cancelled', 'changed my mind')).toBe('cancelled');
  });
  it('writes an event with who and why', async () => {
    const id = await newOrder('placed');
    await callAs(CUST, 'customer', id, 'cancelled', 'too late');
    const e = (await db.query<{ status: string; by_user: string; reason: string }>(`select status, by_user, reason from order_events where order_id=$1`, [id])).rows;
    expect(e).toEqual([{ status: 'cancelled', by_user: CUST, reason: 'too late' }]);
  });
  it('cancelling gives the slot place back', async () => {
    await db.exec(`insert into slots (day,part,capacity,booked) values ('2027-02-01','evening',5,3) on conflict (day,part) do update set booked=3`);
    await callAs(CUST, 'customer', await newOrder('placed', { slot: true }), 'cancelled', 'x');
    expect((await db.query<{ booked: number }>(`select booked from slots where day='2027-02-01' and part='evening'`)).rows[0]!.booked).toBe(2);
  });
  it("a customer cannot touch someone else's order, a rider only their own", async () => {
    await expect(callAs(OTHER, 'customer', await newOrder('placed'), 'cancelled', 'x')).rejects.toMatchObject({ message: expect.stringContaining('not_your_order') });
    await expect(callAs(RIDER, 'rider', await newOrder('billed', { rider: null }), 'out')).rejects.toMatchObject({ message: expect.stringContaining('not_your_order') });
  });
  it('apps cannot update orders.status directly', async () => {
    const id = await newOrder('placed');
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: STAFF, user_role: 'owner' })]);
    await db.exec('set role authenticated');
    try { await expect(db.query(`update orders set status='delivered' where id=$1`, [id])).rejects.toMatchObject({ code: '42501' }); } finally { await db.exec('reset role'); }
  });
  it('signed out gets login_required', async () => {
    await db.query(`select set_config('request.jwt.claims', '', false)`);
    await expect(db.query(`select public.set_order_status(1,'cancelled','x')`)).rejects.toMatchObject({ message: expect.stringContaining('login_required') });
  });
});
