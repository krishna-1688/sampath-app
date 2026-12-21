// M5.6 database rules (0047): home sections with date windows, kits, synonyms and boosts, the "asked for" list.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const [OWNER, BILLER, CUST] = ['fc100000-0000-4000-8000-000000000001', 'fc100000-0000-4000-8000-000000000002', 'fc100000-0000-4000-8000-000000000003'];
const ROLE: Record<string, string> = { [OWNER]: 'owner', [BILLER]: 'billing', [CUST]: 'customer' };
const as = async <T>(sub: string | null, fn: () => Promise<T>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify(sub ? { sub, user_role: ROLE[sub] } : {})]);
  await db.exec('set role ' + (sub ? 'authenticated' : 'anon')); try { return await fn(); } finally { await db.exec('reset role'); }
};
const rpc = <T = unknown>(by: string | null, fn: string, ...args: unknown[]) => as(by, async () => (await db.query<{ r: T }>(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(',')}) r`, args.map((a) => (typeof a === 'object' && a !== null && (!Array.isArray(a) || typeof a[0] === 'object') ? JSON.stringify(a) : a)))).rows[0]!.r);
const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toSatisfy((e: { message: string }) => e.message.includes(code));
let CAT = 0, PROD = 0 as unknown as string, V1 = '', V2 = '', V3 = '';
type Feed = { id: number; kind: string; title_en: string; items: unknown[] }[];
const feed = (zone: string | null = null) => rpc<Feed>(CUST, 'home_feed', zone);
/** Pretend "now" is a given IST time by moving the window instead of the clock: the test reads what the window was stored as. */
const win = async (id: number) => (await db.query<{ s: string; e: string }>(`select starts_at::text s, ends_at::text e from home_sections where id=$1`, [id])).rows[0]!;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [i, u] of [OWNER, BILLER, CUST].entries()) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [u, `+91944477000${i}`]);
  for (const u of [OWNER, BILLER, CUST]) await db.query(`update profiles set role=$2 where id=$1`, [u, ROLE[u]]);
  CAT = (await db.query<{ id: number }>(`insert into categories (name_ta,name_en) values ('மளிகை','Grocery') returning id`)).rows[0]!.id;
  PROD = (await db.query<{ id: string }>(`insert into products (name_ta,name_en,category_id,in_delivery) values ('பருப்பு','Dal',$1,true) returning id`, [CAT])).rows[0]!.id;
  const mk = async (label: string, available: boolean, stock: number | null) => (await db.query<{ id: string }>(`insert into variants (product_id,size_label,mrp,price,available,stock) values ($1,$2,50,45,$3,$4) returning id`, [PROD, label, available, stock])).rows[0]!.id;
  V1 = await mk('1 kg', true, 20); V2 = await mk('2 kg', false, 0); V3 = await mk('500 g', true, 0);
  await db.query(`insert into zones (code,max_km,min_order,fee,free_above) values ('A',3,100,10,500),('B',6,150,20,800) on conflict do nothing`);
}, 120_000);

describe('home sections (M5.6)', () => {
  const sec = (over: Record<string, unknown> = {}) => ({ kind: 'product_rail', title_ta: 'பொங்கல்', title_en: 'Pongal', rule: { source: 'manual' }, items: [{ product_id: PROD }], ...over });
  it('stores a window so the section runs to the end of the end date in IST (23:59 shows, midnight does not)', async () => {
    const id = await rpc<number>(OWNER, 'save_section', sec({ starts_on: '2027-01-10', ends_on: '2027-01-14' }));
    const w = await win(id);
    expect(new Date(w.s.replace(' ', 'T') + (w.s.endsWith('+00') ? ':00' : '')).toISOString()).toBe('2027-01-09T18:30:00.000Z');   // 10 Jan 00:00 IST
    expect(new Date(w.e.replace(' ', 'T') + (w.e.endsWith('+00') ? ':00' : '')).toISOString()).toBe('2027-01-14T18:30:00.000Z');   // 15 Jan 00:00 IST, exclusive
    const shows = async (at: string) => { await db.query(`update home_sections set active=true where id=$1`, [id]); return (await db.query<{ n: number }>(`select count(*)::int n from home_sections where id=$1 and starts_at <= $2::timestamptz and ends_at > $2::timestamptz`, [id, at])).rows[0]!.n; };
    expect(await shows('2027-01-14T23:59:00+05:30')).toBe(1);
    expect(await shows('2027-01-15T00:00:00+05:30')).toBe(0);
    expect(await shows('2027-01-09T23:59:00+05:30')).toBe(0);
    expect(await shows('2027-01-10T00:00:00+05:30')).toBe(1);
  });
  it('home_feed hides a section outside its window and shows it inside, and respects zones', async () => {
    await db.exec(`delete from home_sections`);
    const now = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
    const day = (n: number) => new Date(Date.parse(now) + n * 86400_000).toISOString().slice(0, 10);
    await rpc(OWNER, 'save_section', sec({ title_en: 'Now', starts_on: day(-1), ends_on: day(1) }));
    await rpc(OWNER, 'save_section', sec({ title_en: 'Past', starts_on: day(-9), ends_on: day(-2) }));
    await rpc(OWNER, 'save_section', sec({ title_en: 'Future', starts_on: day(2), ends_on: day(5) }));
    await rpc(OWNER, 'save_section', sec({ title_en: 'OnlyB', zone_codes: ['B'] }));
    expect((await feed('A')).map((s) => s.title_en)).toEqual(['Now']);
    expect((await feed('B')).map((s) => s.title_en).sort()).toEqual(['Now', 'OnlyB']);
  });
  it('zone_codes lists the zones for the zone tick boxes (staff only)', async () => {
    expect(await rpc<string[]>(OWNER, 'zone_codes')).toEqual(expect.arrayContaining(['A', 'B']));
    await fails(rpc(CUST, 'zone_codes'), 'not_allowed');
  });
  it('rejects an end date before the start, an unknown kind or zone; only the owner can save', async () => {
    await fails(rpc(OWNER, 'save_section', sec({ starts_on: '2027-01-10', ends_on: '2027-01-09' })), 'bad_dates');
    await fails(rpc(OWNER, 'save_section', sec({ kind: 'nope' })), 'bad_kind');
    await fails(rpc(OWNER, 'save_section', sec({ zone_codes: ['ZZ'] })), 'bad_zone');
    await fails(rpc(BILLER, 'save_section', sec()), 'not_allowed');
  });
  it('admin_sections gives back the dates as the owner typed them; edit replaces items; reorder and delete work', async () => {
    await db.exec(`delete from home_sections`);
    const a = await rpc<number>(OWNER, 'save_section', sec({ title_en: 'A', starts_on: '2027-01-10', ends_on: '2027-01-14' }));
    const b = await rpc<number>(OWNER, 'save_section', sec({ title_en: 'B' }));
    const list = await rpc<{ id: number; starts_on: string | null; ends_on: string | null; items: unknown[] }[]>(OWNER, 'admin_sections');
    expect(list.find((s) => s.id === a)).toMatchObject({ starts_on: '2027-01-10', ends_on: '2027-01-14' });
    expect(list.find((s) => s.id === b)).toMatchObject({ starts_on: null, ends_on: null });
    await rpc(OWNER, 'save_section', sec({ id: a, title_en: 'A2', starts_on: '2027-01-10', ends_on: '2027-01-14', items: [] }));
    expect((await rpc<{ id: number; items: unknown[] }[]>(OWNER, 'admin_sections')).find((s) => s.id === a)!.items).toEqual([]);
    await rpc(OWNER, 'reorder_sections', [b, a]);
    expect((await rpc<{ id: number }[]>(OWNER, 'admin_sections')).map((s) => s.id)).toEqual([b, a]);
    await rpc(OWNER, 'delete_section', a);
    expect((await rpc<{ id: number }[]>(OWNER, 'admin_sections')).map((s) => s.id)).toEqual([b]);
  });
});

describe('kits (M5.6)', () => {
  const kit = (items: unknown[], over: Record<string, unknown> = {}) => ({ name_ta: 'பொங்கல் தொகுப்பு', name_en: 'Pongal kit', items, active: true, ...over });
  it('saves a kit and lists it', async () => {
    const id = await rpc<number>(OWNER, 'save_kit', kit([{ variant_id: V1, qty: 2 }]));
    expect((await rpc<{ id: number; items: unknown[] }[]>(OWNER, 'admin_kits')).find((k) => k.id === id)!.items).toHaveLength(1);
  });
  it('a kit with a sold-out size still adds the rest and says which one was skipped', async () => {
    const id = await rpc<number>(OWNER, 'save_kit', kit([{ variant_id: V1, qty: 2 }, { variant_id: V2, qty: 1 }, { variant_id: V3, qty: 1 }]));
    const r = await rpc<{ lines: { variant_id: string; qty: number }[]; skipped: { variant_id: string; name_en: string; size_label: string }[] }>(CUST, 'kit_add_lines', id);
    expect(r.lines).toEqual([{ variant_id: V1, qty: 2 }]);
    expect(r.skipped.map((s) => s.variant_id).sort()).toEqual([V2, V3].sort());
    expect(r.skipped[0]).toMatchObject({ name_en: 'Dal' });
  });
  it('rejects empty kits, bad quantities, unknown sizes and non-owners', async () => {
    await fails(rpc(OWNER, 'save_kit', kit([])), 'no_items');
    await fails(rpc(OWNER, 'save_kit', kit([{ variant_id: V1, qty: 0 }])), 'bad_qty');
    await fails(rpc(OWNER, 'save_kit', kit([{ variant_id: '00000000-0000-4000-8000-000000000000', qty: 1 }])), 'no_such_size');
    await fails(rpc(OWNER, 'save_kit', kit([{ variant_id: V1, qty: 1 }], { name_en: ' ' })), 'names_required');
    await fails(rpc(BILLER, 'save_kit', kit([{ variant_id: V1, qty: 1 }])), 'not_allowed');
  });
  it('an inactive kit adds nothing (no_such_kit)', async () => {
    const id = await rpc<number>(OWNER, 'save_kit', kit([{ variant_id: V1, qty: 1 }], { active: false }));
    await fails(rpc(CUST, 'kit_add_lines', id), 'no_such_kit');
  });
  it('delete removes the kit', async () => {
    const id = await rpc<number>(OWNER, 'save_kit', kit([{ variant_id: V1, qty: 1 }]));
    await rpc(OWNER, 'delete_kit', id);
    expect((await rpc<{ id: number }[]>(OWNER, 'admin_kits')).some((k) => k.id === id)).toBe(false);
  });
});

describe('synonyms and boosts (M5.6)', () => {
  const names = async (q: string) => (await rpc<{ items: { name_en: string }[] }>(CUST, 'search_products', q)).items.map((i) => i.name_en);
  it('a saved synonym changes the very next search; deleting it changes it back', async () => {
    expect(await names('qwvkit')).not.toContain('Dal');
    const id = await rpc<number>(OWNER, 'save_synonym', 'Qwvkit', 'dal');
    expect(await names('qwvkit')).toContain('Dal');
    await rpc(OWNER, 'delete_synonym', id);
    expect(await names('qwvkit')).not.toContain('Dal');
  });
  it('saving the same pair twice keeps one row; empty words are refused; only the owner saves', async () => {
    const a = await rpc<number>(OWNER, 'save_synonym', 'paruppu', 'dal');
    const b = await rpc<number>(OWNER, 'save_synonym', ' PARUPPU ', 'dal');
    expect(b).toBe(a);
    expect((await rpc<{ term: string }[]>(OWNER, 'admin_synonyms')).filter((s) => s.term === 'paruppu')).toHaveLength(1);
    await fails(rpc(OWNER, 'save_synonym', ' ', 'dal'), 'term_required');
    await fails(rpc(OWNER, 'save_synonym', 'x', ''), 'term_required');
    await fails(rpc(BILLER, 'save_synonym', 'x', 'dal'), 'not_allowed');
  });
  it('a boost can be saved, listed and removed; its size is limited to -1..1', async () => {
    await rpc(OWNER, 'save_boost', 'dal', PROD, 0.5, 'pongal');
    expect((await rpc<{ q: string; product_id: string; boost: number }[]>(OWNER, 'admin_boosts'))[0]).toMatchObject({ q: 'dal', product_id: PROD });
    await fails(rpc(OWNER, 'save_boost', 'dal', PROD, 3, null), 'bad_boost');
    await rpc(OWNER, 'delete_boost', 'dal', PROD);
    expect(await rpc<unknown[]>(OWNER, 'admin_boosts')).toEqual([]);
  });
});

describe('"asked for" list (M5.6)', () => {
  it('groups the same ask (any case) with a count, newest first; resolving closes all of them', async () => {
    for (const t of ['Murukku', 'murukku ', 'Appalam']) await rpc(CUST, 'request_product', t);
    const r = await rpc<{ asked: { text: string; n: number }[]; searched: { q: string; n: number }[] }>(OWNER, 'admin_requests');
    expect(r.asked.find((x) => x.text.toLowerCase() === 'murukku')!.n).toBe(2);
    expect(r.asked.length).toBe(2);
    await rpc(OWNER, 'resolve_requests', 'murukku', 'added', PROD);
    expect((await rpc<{ asked: { text: string }[] }>(OWNER, 'admin_requests')).asked.map((x) => x.text.toLowerCase())).toEqual(['appalam']);
    await fails(rpc(OWNER, 'resolve_requests', 'appalam', 'bogus', null), 'bad_status');
  });
  it('lists searches that found nothing, most frequent first', async () => {
    for (let i = 0; i < 3; i++) await rpc(CUST, 'search_products', 'zzqxv');
    await rpc(CUST, 'search_products', 'qqwwee');
    const r = await rpc<{ searched: { q: string; n: number }[] }>(OWNER, 'admin_requests');
    expect(r.searched[0]).toMatchObject({ q: 'zzqxv', n: 3 });
  });
  it('is closed to customers', async () => {
    await fails(rpc(CUST, 'admin_requests'), 'not_allowed');
  });
});
