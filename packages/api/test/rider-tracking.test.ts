// D-037 (0057): live rider position. Only the newest place, only while an order is out, and only for the people who need it.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `fe200000-0000-4000-8000-00000000000${n}`;
const [ME, OTHER, RIDER, RIDER2, OWNER, PICKER, BILLING] = [1, 2, 3, 4, 5, 6, 7].map(id) as [string, string, string, string, string, string, string];
const ROLE: Record<string, string> = { [ME]: 'customer', [OTHER]: 'customer', [RIDER]: 'rider', [RIDER2]: 'rider', [OWNER]: 'owner', [PICKER]: 'picker', [BILLING]: 'billing' };
const as = async <T>(sub: string | null, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub, user_role: ROLE[sub] }) : '']);
  await db.exec(`set role ${sub ? 'authenticated' : 'anon'}`);
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const rpc = <T = unknown>(by: string | null, fn: string, ...args: unknown[]) =>
  as(by, async () => (await db.query<{ r: T }>(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(',')}) r`, args)).rows[0]!.r);
const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(code));
const share = (by: string | null, lat = 11.19, lng = 78.87) => rpc<boolean>(by, 'rider_share_position', lat, lng);
type Seen = { lat: number; lng: number; seconds_ago: number; house_lat: number; house_lng: number };
const see = (by: string | null, order: number) => rpc<Seen | null>(by, 'order_rider_position', order);
const kept = async () => (await db.query<{ rider_id: string }>('select rider_id from rider_positions')).rows.map((r) => r.rider_id);

let mine: number, theirs: number;
const order = async (user: string, status: string, rider: string | null) => Number((await db.query<{ id: number }>(
  `insert into orders (user_id, address_id, status, rider_id) values ($1, (select id from addresses where user_id = $1), $2, $3) returning id`, [user, status, rider])).rows[0]!.id);
const setStatus = (o: number, s: string) => db.query('update orders set status = $2 where id = $1', [o, s]);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of Object.keys(ROLE).entries()) {
    await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944499000${i}`]);
    await db.query(`update profiles set role = $2, name = $3 where id = $1`, [u, ROLE[u], ROLE[u] === 'rider' ? `Rider ${i}` : null]);
  }
  for (const u of [ME, OTHER]) await db.query(`insert into addresses (user_id, label, village, landmark, lat, lng, km) values ($1,'home','Melur','temple',11.2,78.9,1.2)`, [u]);
}, 120_000);
beforeEach(async () => {
  // Orders of earlier tests are closed, so every test starts with exactly one order out per rider.
  await db.query(`update orders set status = 'cancelled' where user_id = any($1::uuid[])`, [[ME, OTHER]]);
  mine = await order(ME, 'out', RIDER);
  theirs = await order(OTHER, 'out', RIDER2);
});

describe('rider_share_position', () => {
  it('keeps one place per rider: the newest', async () => {
    expect(await share(RIDER, 11.19, 78.87)).toBe(true);
    expect(await share(RIDER, 11.195, 78.88)).toBe(true);
    const rows = (await db.query<{ lat: number; lng: number }>('select lat, lng from rider_positions')).rows;
    expect(rows).toEqual([{ lat: 11.195, lng: 78.88 }]);
  });
  it('says "stop" and keeps nothing when the rider has no order out', async () => {
    await setStatus(mine, 'billed');
    expect(await share(RIDER)).toBe(false);
    expect(await kept()).toEqual([]);
  });
  it('only riders may share', async () => {
    for (const who of [ME, OWNER, PICKER, BILLING]) await fails(share(who), 'not_allowed');
    await expect(share(null)).rejects.toThrow();
  });
  it('refuses places that are not on earth', async () => {
    for (const [a, b] of [[91, 78], [-91, 78], [11, 181], [null, 78], [11, null], ['NaN', 78], [11, 'NaN'], ['Infinity', 78]] as const) {
      await fails(share(RIDER, a as number, b as number), 'bad_position');
    }
  });
});

describe('the place is forgotten', () => {
  it('when the last order out is delivered, not before', async () => {
    const second = await order(ME, 'out', RIDER);
    await share(RIDER);
    await share(RIDER2);
    await setStatus(mine, 'delivered');
    expect((await kept()).sort()).toEqual([RIDER, RIDER2]);
    await setStatus(second, 'returned');
    expect(await kept()).toEqual([RIDER2]);
  });
  it('when the order goes to another rider', async () => {
    await share(RIDER);
    await db.query('update orders set rider_id = $2 where id = $1', [mine, RIDER2]);
    expect(await kept()).toEqual([]);
  });
});

describe('order_rider_position', () => {
  it('the customer sees the rider and their own house while the order is out', async () => {
    await share(RIDER, 11.19, 78.87);
    const r = (await see(ME, mine))!;
    expect(r).toMatchObject({ lat: 11.19, lng: 78.87, house_lat: 11.2, house_lng: 78.9 });
    expect(r.seconds_ago).toBeGreaterThanOrEqual(0);
    expect(r.seconds_ago).toBeLessThan(60);
  });
  it('says how old the place is by the server clock', async () => {
    await share(RIDER);
    await db.query(`update rider_positions set at = now() - interval '5 minutes'`);
    expect((await see(ME, mine))!.seconds_ago).toBeGreaterThanOrEqual(300);
  });
  it('nothing before the rider shared, before the order is out, or after it', async () => {
    expect(await see(ME, mine)).toBeNull();
    await order(ME, 'out', RIDER); // keeps the rider's place alive
    await share(RIDER);
    for (const s of ['billed', 'delivered', 'returned', 'cancelled']) {
      await setStatus(mine, s);
      expect(await see(ME, mine)).toBeNull();
    }
  });
  it("never for somebody else's order, whether it exists or not", async () => {
    await share(RIDER);
    await share(RIDER2);
    await fails(see(ME, theirs), 'no_such_order');
    await fails(see(ME, 999_999_999), 'no_such_order');
    await fails(see(RIDER, theirs), 'no_such_order');
    await expect(see(null, mine)).rejects.toThrow();
  });
});

describe('riders_live (the shop)', () => {
  type Live = { rider_id: string; name: string; lat: number | null; out: number; seconds_ago: number | null };
  it('the owner and billing see every rider who is out, with the age and the number of orders', async () => {
    await order(ME, 'out', RIDER);
    await share(RIDER, 11.19, 78.87);
    await share(RIDER2);
    for (const who of [OWNER, BILLING]) {
      const r = await rpc<Live[]>(who, 'riders_live');
      expect(r.map((x) => x.rider_id).sort()).toEqual([RIDER, RIDER2]);
      expect(r.find((x) => x.rider_id === RIDER)).toMatchObject({ name: 'Rider 2', lat: 11.19, out: 2 });
    }
  });
  it('a rider who is out but does not share is listed without a place', async () => {
    await share(RIDER);
    const r = await rpc<Live[]>(OWNER, 'riders_live');
    expect(r.find((x) => x.rider_id === RIDER2)).toMatchObject({ lat: null, seconds_ago: null });
  });
  it('nobody else', async () => {
    for (const who of [ME, RIDER, PICKER]) await fails(rpc(who, 'riders_live'), 'not_allowed');
    await expect(rpc(null, 'riders_live')).rejects.toThrow();
  });
});

describe('the table itself', () => {
  it('cannot be read or written directly by anybody, even with the default Supabase grants', async () => {
    await share(RIDER);
    await db.exec('grant all on rider_positions to anon, authenticated');
    for (const who of [null, ME, RIDER, RIDER2, OWNER]) {
      expect((await as(who, () => db.query('select * from rider_positions'))).rows).toEqual([]);
      await expect(as(who, () => db.query(`insert into rider_positions (rider_id, lat, lng) values ('${RIDER2}', 1, 1)`))).rejects.toThrow();
      expect((await as(who, () => db.query('update rider_positions set lat = 1'))).affectedRows ?? 0).toBe(0);
    }
    expect((await db.query<{ lat: number }>('select lat from rider_positions')).rows).toEqual([{ lat: 11.19 }]);
  });
});
