// M6.5 database rules (0048): list, edit, delete and choose the default address.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [ME, OTHER] = ['fd100000-0000-4000-8000-000000000001', 'fd100000-0000-4000-8000-000000000002'];
const as = async <T>(sub: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: 'customer' })]);
  await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); }
};
const rpc = <T = unknown>(by: string, fn: string, ...args: unknown[]) => as(by, async () => (await db.query<{ r: T }>(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(',')}) r`, args)).rows[0]!.r);
const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(code));
type Addr = { id: string; label: string; landmark: string; is_default: boolean; alt_phone: string | null };
const mine = (by = ME) => rpc<Addr[]>(by, 'my_addresses');
const add = async (label: string, by = ME) => (await rpc<{ address_id: string }>(by, 'save_address', label, 'Melur', 'near the temple', 11.2342, 78.8821, null)).address_id;
const order = (addr: string, status: string) => db.query(`insert into orders (user_id, address_id, status) values ($1,$2,$3)`, [ME, addr, status]);
const clearOrders = () => db.query(`delete from orders where user_id = any($1::uuid[])`, [[ME, OTHER]]);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [ME, OTHER].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944488000${i}`]);
  await db.query(`insert into settings (key, value) values ('shop_lat', '11.2342'::jsonb), ('shop_lng', '78.8821'::jsonb) on conflict (key) do update set value = excluded.value`);
}, 120_000);
beforeEach(async () => {
  await clearOrders();
  await db.query(`delete from addresses where user_id = any($1::uuid[])`, [[ME, OTHER]]);
});

describe('default address (M6.5)', () => {
  it('the first address becomes the default; later ones do not', async () => {
    const a = await add('home'); const b = await add('parents');
    const list = await mine();
    expect(list.find((x) => x.id === a)!.is_default).toBe(true);
    expect(list.find((x) => x.id === b)!.is_default).toBe(false);
    expect(list.map((x) => x.id)).toEqual([b, a]);   // still newest first (M7.6); the default is the flag
  });
  it('choosing another default moves it (only one default)', async () => {
    const a = await add('home'); const b = await add('parents');
    await rpc(ME, 'set_default_address', b);
    const list = await mine();
    expect(list.filter((x) => x.is_default).map((x) => x.id)).toEqual([b]);
    expect(list.map((x) => x.id)).toEqual([b, a]);
    expect(list.some((x) => x.id === a)).toBe(true);
  });
  it("cannot make someone else's address my default", async () => {
    const theirs = await add('home', OTHER);
    await add('home');
    await fails(rpc(ME, 'set_default_address', theirs), 'no_such_address');
  });
});

describe('delete_address (M6.5)', () => {
  it('cannot delete an address used by an open order', async () => {
    const a = await add('home'); await add('parents');
    for (const s of ['placed', 'picking', 'out', 'list_received', 'returned']) {
      await clearOrders();
      await order(a, s);
      await fails(rpc(ME, 'delete_address', a), 'address_in_use');
    }
  });
  it('can delete one used only by finished orders; old orders keep their address', async () => {
    const a = await add('home'); await add('parents');
    await order(a, 'delivered'); await order(a, 'cancelled');
    await rpc(ME, 'delete_address', a);
    expect((await mine()).some((x) => x.id === a)).toBe(false);
    expect((await db.query(`select 1 from orders where address_id=$1`, [a])).rows).toHaveLength(2);
  });
  it('deleting the default makes the next one (newest) the default', async () => {
    const a = await add('home'); const b = await add('parents'); const c = await add('shop');
    await rpc(ME, 'delete_address', a);
    const list = await mine();
    expect(list.filter((x) => x.is_default).map((x) => x.id)).toEqual([c]);
    expect(list.map((x) => x.id).sort()).toEqual([b, c].sort());
  });
  it('deleting the last address leaves none; the next new one becomes default', async () => {
    const a = await add('home');
    await rpc(ME, 'delete_address', a);
    expect(await mine()).toEqual([]);
    const b = await add('home');
    expect((await mine())[0]).toMatchObject({ id: b, is_default: true });
  });
  it("cannot delete someone else's address", async () => {
    const theirs = await add('home', OTHER);
    await fails(rpc(ME, 'delete_address', theirs), 'no_such_address');
  });
  it('a deleted address cannot be used for a new order', async () => {
    const a = await add('home'); await add('parents');
    await rpc(ME, 'delete_address', a);
    await fails(order(a, 'placed'), 'bad_address');
  });
});

describe('update_address (M6.5)', () => {
  it('changes label, village, landmark and second phone; the pin, km and zone stay', async () => {
    const a = await add('home');
    const before = (await db.query<{ km: string; zone: string }>(`select km::text, zone from addresses where id=$1`, [a])).rows[0]!;
    await rpc(ME, 'update_address', a, 'parents', 'Pudhur', 'opposite the school', '+919876543210');
    const x = (await mine()).find((y) => y.id === a)!;
    expect(x).toMatchObject({ label: 'parents', landmark: 'opposite the school', alt_phone: '+919876543210' });
    expect((await db.query<{ km: string; zone: string }>(`select km::text, zone from addresses where id=$1`, [a])).rows[0]).toEqual(before);
  });
  it('landmark must be 5-120 characters and label is required', async () => {
    const a = await add('home');
    await fails(rpc(ME, 'update_address', a, 'home', 'Melur', 'abc', null), 'bad_landmark');
    await fails(rpc(ME, 'update_address', a, ' ', 'Melur', 'near the temple', null), 'label_required');
  });
  it("cannot edit someone else's address", async () => {
    const theirs = await add('home', OTHER);
    await fails(rpc(ME, 'update_address', theirs, 'x', 'Melur', 'near the temple', null), 'no_such_address');
  });
});
