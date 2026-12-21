// M9.3 place_order_phone + find_customer (0033). PGlite. The clock is passed to the internal _place_order_phone_at.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const id = (n: number) => `fa000000-0000-4000-8000-00000000000${n}`;
const [CUST, OTHER, BILLER, OWNER, PICKER, RIDER, BLOCKED] = [1, 2, 3, 4, 5, 6, 7].map(id) as string[] as [string, string, string, string, string, string, string];
const ROLE: Record<string, string> = { [CUST]: 'customer', [OTHER]: 'customer', [BLOCKED]: 'customer', [BILLER]: 'billing', [OWNER]: 'owner', [PICKER]: 'picker', [RIDER]: 'rider' };
const BEFORE = '2027-01-04T07:29:59Z';
const AT = '2027-01-04T07:30:00Z';
let A1 = '', A2 = '', AB = '', rice = '';
type R = { order_id: number; slot_day: string; slot_part: string; total: number; repeat: boolean };
const claims = (sub: string) => db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: ROLE[sub] })]);
async function phone(by: string, user: string, addr: string, items: unknown[], o: { key?: string | null; now?: string } = {}): Promise<R> {
  await claims(by);
  return (await db.query<{ r: R }>(`select public._place_order_phone_at($1,$2,$3::jsonb,'call','cash',null,null,$4,$5::timestamptz) r`, [user, addr, JSON.stringify(items), o.key ?? null, o.now ?? BEFORE])).rows[0]!.r;
}
async function app(by: string, addr: string, items: unknown[], now = BEFORE): Promise<R> {
  await claims(by);
  return (await db.query<{ r: R }>(`select public._place_order_at($1,$2::jsonb,'call','cash',null,null,null,$3::timestamptz) r`, [addr, JSON.stringify(items), now])).rows[0]!.r;
}
const fails = (p: Promise<unknown>, msg: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(msg));
const mk = async (name: string, price: number) => {
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ($1,$1,true) returning id`, [name])).rows[0]!.id;
  return (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,available,max_qty) values ($1,'1',$2,$2,true,10) returning id`, [p, price])).rows[0]!.id;
};

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const u of [CUST, OTHER, BILLER, OWNER, PICKER, RIDER, BLOCKED]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944450${u.slice(-4)}`]);
  for (const u of [CUST, OTHER, BILLER, OWNER, PICKER, RIDER, BLOCKED]) await db.query(`update profiles set role=$2, name=$3 where id=$1`, [u, ROLE[u], `N${u.slice(-1)}`]);
  await db.query(`update profiles set blocked = true where id = $1`, [BLOCKED]);
  const addr = async (u: string) => (await db.query<{ id: string }>(`insert into addresses (user_id,label,village,zone) values ($1,'home','Pudhur','A') returning id`, [u])).rows[0]!.id;
  [A1, A2, AB] = [await addr(CUST), await addr(OTHER), await addr(BLOCKED)] as [string, string, string];
  await db.exec(`update zones set min_order=300, fee=10, free_above=500 where code='A'`);
  rice = await mk('t-rice', 200);
  await db.exec('delete from slots');
  await db.query(`select public.make_slots(7, '2027-01-04T05:00:00Z')`);
}, 120_000);

describe('place_order_phone', () => {
  it('billing places an order for a customer: owned by them, kind and source phone, placed by staff', async () => {
    const r = await phone(BILLER, CUST, A1, [{ variant_id: rice, qty: 2 }]);
    const o = (await db.query<{ user_id: string; kind: string; source: string; status: string }>(`select user_id, kind, source, status from orders where id=$1`, [r.order_id])).rows[0]!;
    expect(o).toEqual({ user_id: CUST, kind: 'phone', source: 'phone', status: 'placed' });
    const ev = (await db.query<{ by_user: string }>(`select by_user from order_events where order_id=$1 and status='placed'`, [r.order_id])).rows[0]!;
    expect(ev.by_user).toBe(BILLER);
  });
  it('the owner can too', async () => {
    const r = await phone(OWNER, OTHER, A2, [{ variant_id: rice, qty: 2 }]);
    expect(r.order_id).toBeGreaterThan(0);
  });
  it('prices and slots follow exactly the app rules, before and after the cutoff', async () => {
    for (const now of [BEFORE, AT]) {
      const a = await app(CUST, A1, [{ variant_id: rice, qty: 2 }], now);
      const p = await phone(BILLER, CUST, A1, [{ variant_id: rice, qty: 2 }], { now });
      expect([p.slot_day, p.slot_part, Number(p.total)]).toEqual([a.slot_day, a.slot_part, Number(a.total)]);
    }
  });
  it('the same minimum order rule applies', async () => {
    await fails(phone(BILLER, CUST, A1, [{ variant_id: rice, qty: 1 }]), 'below_min');
  });
  it('customers, pickers and riders cannot place phone orders (no way to pass another user id)', async () => {
    for (const u of [CUST, PICKER, RIDER]) await fails(phone(u, OTHER, A2, [{ variant_id: rice, qty: 2 }]), 'not_allowed');
  });
  it('an address that is not the customer\'s is refused, and a blocked customer is refused', async () => {
    await fails(phone(BILLER, CUST, A2, [{ variant_id: rice, qty: 2 }]), 'bad_address');
    await fails(phone(BILLER, BLOCKED, AB, [{ variant_id: rice, qty: 2 }]), 'blocked');
  });
  it('an unknown customer is refused', async () => {
    await fails(phone(BILLER, id(9), A1, [{ variant_id: rice, qty: 2 }]), 'no_such_customer');
  });
  it('the same key twice places one order', async () => {
    const a = await phone(BILLER, CUST, A1, [{ variant_id: rice, qty: 2 }], { key: 'ph-1' });
    const b = await phone(BILLER, CUST, A1, [{ variant_id: rice, qty: 2 }], { key: 'ph-1' });
    expect(b).toMatchObject({ order_id: a.order_id, repeat: true });
  });
  it('the app path still works for customers and still places kind items', async () => {
    const r = await app(CUST, A1, [{ variant_id: rice, qty: 2 }]);
    expect((await db.query<{ kind: string; source: string }>(`select kind, source from orders where id=$1`, [r.order_id])).rows[0]).toEqual({ kind: 'items', source: 'app' });
  });
});

describe('find_customer', () => {
  const find = async (by: string, ph: string) => { await claims(by); await db.exec('set role authenticated'); try { return (await db.query<{ r: { id: string; name: string; addresses: { id: string; village: string }[] } | null }>(`select public.find_customer($1) r`, [ph])).rows[0]!.r; } finally { await db.exec('reset role'); } };
  it('finds a customer by phone with their addresses, tolerating spaces and a missing +91', async () => {
    const ph = (await db.query<{ phone: string }>(`select phone from profiles where id=$1`, [CUST])).rows[0]!.phone;
    for (const q of [ph, ph.replace('+91', ''), ph.replace('+91', '+91 ')]) {
      const r = await find(BILLER, q);
      expect(r).toMatchObject({ id: CUST, name: 'N1' });
      expect(r!.addresses.map((a) => a.village)).toContain('Pudhur');
    }
  });
  it('returns null for an unknown phone, and refuses non-staff', async () => {
    expect(await find(OWNER, '9111111111')).toBeNull();
    await expect(find(CUST, '9111111111')).rejects.toMatchObject({ message: expect.stringContaining('not_allowed') });
  });
});
