// M9.5 record_bill and M10.1 record_pick in PGlite (pgTAP twins pending Docker).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const CUST = 'e0000000-0000-4000-8000-000000000001';
const BILLER = 'e0000000-0000-4000-8000-000000000002';
const PICKER = 'e0000000-0000-4000-8000-000000000003';
const OWNER = 'e0000000-0000-4000-8000-000000000004';
let v1 = '', v2 = '', v3 = '';

const as = async <T>(sub: string, role: string, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub, user_role: role })]);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const mkVariant = async (stock: number) => {
  const p = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,in_delivery) values ('x','x',true) returning id`)).rows[0]!.id;
  return (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,stock) values ($1,'1',10,10,$2) returning id`, [p, stock])).rows[0]!.id;
};
const mkOrder = async (status: string, est = 500, rule = 'call') =>
  (await db.query<{ id: number }>(`insert into orders (user_id,status,est_total,missing_rule) values ($1,$2,$3,$4) returning id`, [CUST, status, est, rule])).rows[0]!.id;
const addLine = (oid: number, v: string, qty: number) => db.query(`insert into order_items (order_id,variant_id,qty,price) values ($1,$2,$3,10)`, [oid, v, qty]);
const stock = async (v: string) => Number((await db.query<{ s: string }>(`select stock s from variants where id=$1`, [v])).rows[0]!.s);
const bill = (sub: string, role: string, oid: number, no: string, amt: number) =>
  as(sub, role, async () => (await db.query<{ r: { flag: boolean; corrected: boolean } }>(`select public.record_bill($1,$2,$3,null) r`, [oid, no, amt])).rows[0]!.r);
const pick = (sub: string, role: string, oid: number, lines: unknown[]) =>
  as(sub, role, () => db.query(`select public.record_pick($1,$2::jsonb)`, [oid, JSON.stringify(lines)]));
const msg = (m: string) => ({ message: expect.stringContaining(m) });

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[CUST, '1'], [BILLER, '2'], [PICKER, '3'], [OWNER, '4']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, `+91977770000${ph}`]);
  [v1, v2, v3] = [await mkVariant(20), await mkVariant(20), await mkVariant(20)] as [string, string, string];
}, 120_000);

describe('record_bill (M9.5)', () => {
  it('billing moves a packed order to billed with number, amount and an event', async () => {
    const o = await mkOrder('packed');
    const r = await bill(BILLER, 'billing', o, 'SD-1', 520);
    expect(r.flag).toBe(false);
    const row = (await db.query<{ status: string; bill_no: string; final_total: string }>(`select status, bill_no, final_total from orders where id=$1`, [o])).rows[0]!;
    expect(row).toEqual({ status: 'billed', bill_no: 'SD-1', final_total: '520.00' });
    expect((await db.query(`select 1 from order_events where order_id=$1 and status='billed' and by_user=$2`, [o, BILLER])).rows).toHaveLength(1);
  });
  it('only billing or owner, only from packed', async () => {
    const o = await mkOrder('packed');
    await expect(bill(PICKER, 'picker', o, 'SD-2', 100)).rejects.toMatchObject(msg('not_allowed'));
    await expect(bill(CUST, 'customer', o, 'SD-2', 100)).rejects.toMatchObject(msg('not_allowed'));
    await expect(bill(BILLER, 'billing', await mkOrder('placed'), 'SD-3', 100)).rejects.toMatchObject(msg('invalid_transition'));
  });
  it('bill number is required and unique, naming the other order', async () => {
    const a = await mkOrder('packed'); const b = await mkOrder('packed');
    await bill(BILLER, 'billing', a, 'SD-9', 100);
    await expect(bill(BILLER, 'billing', b, 'SD-9', 100)).rejects.toSatisfy((e: { message: string; detail?: string }) => e.message.includes('bill_no_taken') && e.detail === String(a));
    await expect(bill(BILLER, 'billing', b, '  ', 100)).rejects.toMatchObject(msg('bill_no_required'));
  });
  it('amount must be positive with at most 2 decimals', async () => {
    const o = await mkOrder('packed');
    for (const bad of [0, -5, 10.123]) await expect(bill(BILLER, 'billing', o, `SD-${bad}`, bad)).rejects.toMatchObject(msg('bad_amount'));
  });
  it('flags a bill far from the estimate: more than max(50, 10%)', async () => {
    expect((await bill(BILLER, 'billing', await mkOrder('packed', 500), 'F-1', 550)).flag).toBe(false); // diff 50 = limit, not over
    expect((await bill(BILLER, 'billing', await mkOrder('packed', 500), 'F-2', 551)).flag).toBe(true);
    expect((await bill(BILLER, 'billing', await mkOrder('packed', 2000), 'F-3', 2200)).flag).toBe(false); // 10% = 200
    expect((await bill(BILLER, 'billing', await mkOrder('packed', 2000), 'F-4', 2201)).flag).toBe(true);
  });
  it('only the owner can fix a typo after billing, and the event shows old and new', async () => {
    const o = await mkOrder('packed');
    await bill(BILLER, 'billing', o, 'T-1', 100);
    await expect(bill(BILLER, 'billing', o, 'T-1b', 110)).rejects.toMatchObject(msg('not_allowed'));
    const r = await bill(OWNER, 'owner', o, 'T-1b', 110);
    expect(r.corrected).toBe(true);
    const e = (await db.query<{ reason: string }>(`select reason from order_events where order_id=$1 and reason like 'bill corrected%'`, [o])).rows[0]!;
    expect(e.reason).toContain('T-1');
    expect(e.reason).toContain('T-1b');
  });
  it('no fix once the order is out', async () => {
    const o = await mkOrder('out');
    await expect(bill(OWNER, 'owner', o, 'T-9', 1)).rejects.toMatchObject(msg('invalid_transition'));
  });
});

describe('record_pick (M10.1)', () => {
  it('a picked line lowers stock by the picked quantity; picked above ordered is refused', async () => {
    const o = await mkOrder('picking'); await addLine(o, v1, 3);
    const before = await stock(v1);
    await pick(PICKER, 'picker', o, [{ variant_id: v1, picked_qty: 3 }]);
    expect(await stock(v1)).toBe(before - 3);
    await expect(pick(PICKER, 'picker', o, [{ variant_id: v1, picked_qty: 4 }])).rejects.toMatchObject(msg('bad_qty'));
  });
  it('undo restores stock with a compensating move, not a delete', async () => {
    const o = await mkOrder('picking'); await addLine(o, v2, 4);
    const before = await stock(v2);
    await pick(PICKER, 'picker', o, [{ variant_id: v2, picked_qty: 4 }]);
    await pick(PICKER, 'picker', o, [{ variant_id: v2, picked_qty: 1 }]);
    expect(await stock(v2)).toBe(before - 1);
    await pick(PICKER, 'picker', o, [{ variant_id: v2, picked_qty: 0 }]);
    expect(await stock(v2)).toBe(before);
    const kinds = (await db.query<{ kind: string }>(`select kind from stock_moves where order_id=$1 order by id`, [o])).rows.map((x) => x.kind);
    expect(kinds).toEqual(['pick', 'in', 'in']);
  });
  it('out of stock follows the missing rule', async () => {
    const remove = await mkOrder('picking', 500, 'remove'); await addLine(remove, v1, 1);
    await pick(PICKER, 'picker', remove, [{ variant_id: v1, out_of_stock: true }]);
    expect((await db.query<{ line_status: string }>(`select line_status from order_items where order_id=$1`, [remove])).rows[0]!.line_status).toBe('missing');

    const call = await mkOrder('picking', 500, 'call'); await addLine(call, v1, 1);
    await pick(PICKER, 'picker', call, [{ variant_id: v1, out_of_stock: true }]);
    expect((await db.query<{ line_status: string }>(`select line_status from order_items where order_id=$1`, [call])).rows[0]!.line_status).toBe('waiting_customer');

    const rep = await mkOrder('picking', 500, 'replace'); await addLine(rep, v1, 2);
    await expect(pick(PICKER, 'picker', rep, [{ variant_id: v1, out_of_stock: true }])).rejects.toMatchObject(msg('swap_required'));
    const s3 = await stock(v3);
    await pick(PICKER, 'picker', rep, [{ variant_id: v1, out_of_stock: true, swap_id: v3 }]);
    const row = (await db.query<{ line_status: string; swap_id: string }>(`select line_status, swap_id from order_items where order_id=$1`, [rep])).rows[0]!;
    expect(row).toEqual({ line_status: 'swapped', swap_id: v3 });
    expect(await stock(v3)).toBe(s3 - 2);
  });
  it('only picker or owner, only while picking', async () => {
    const o = await mkOrder('picking'); await addLine(o, v1, 1);
    await expect(pick(BILLER, 'billing', o, [{ variant_id: v1, picked_qty: 1 }])).rejects.toMatchObject(msg('not_allowed'));
    const packed = await mkOrder('packed'); await addLine(packed, v1, 1);
    await expect(pick(PICKER, 'picker', packed, [{ variant_id: v1, picked_qty: 1 }])).rejects.toMatchObject(msg('not_picking'));
  });
  it('every pick records who and when', async () => {
    const o = await mkOrder('picking'); await addLine(o, v1, 1);
    await pick(PICKER, 'picker', o, [{ variant_id: v1, picked_qty: 1 }]);
    const m = (await db.query<{ by_user: string; at: string }>(`select by_user, at from stock_moves where order_id=$1`, [o])).rows[0]!;
    expect(m.by_user).toBe(PICKER);
    expect(m.at).toBeTruthy();
  });
});
