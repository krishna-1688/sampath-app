// M6.1 in PGlite (pgTAP twin pending Docker). Shop coordinates here are TEST values, not the real shop.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const U1 = 'd0000000-0000-4000-8000-000000000001';
const U2 = 'd0000000-0000-4000-8000-000000000002';
const SHOP = { lat: 11.0, lng: 78.0 };
type Res = { status: string; zone?: string; km: number; address_id?: string };

const asUser = async (sub: string | null, fn: () => Promise<unknown>) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub }) : '']);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const save = (sub: string, lat: number | null, lng: number | null) =>
  asUser(sub, async () => (await db.query<{ r: Res }>(`select public.save_address('home','Village','near temple',$1,$2) r`, [lat, lng])).rows[0]!.r) as Promise<Res>;
const kmFor = async (lat: number, lng: number) => Number((await db.query<{ k: number }>(`select round(public.haversine_km($1,$2,$3,$4)::numeric,3) k`, [SHOP.lat, SHOP.lng, lat, lng])).rows[0]!.k);
const setZones = (a: number, b: number, c: number) => db.query(`update zones set max_km = case code when 'A' then $1::numeric when 'B' then $2::numeric else $3::numeric end`, [a, b, c]);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  for (const [id, ph] of [[U1, '+919666600001'], [U2, '+919666600002']]) await db.query(`insert into auth.users (id, phone) values ($1,$2)`, [id, ph]);
}, 120_000);

describe('shop location', () => {
  it('refuses to compute anything while the shop pin is not set', async () => {
    await db.exec(`update settings set value='null' where key in ('shop_lat', 'shop_lng')`); // 0056 fills them
    await expect(save(U1, 11.01, 78.01)).rejects.toMatchObject({ message: expect.stringContaining('shop_location_not_set') });
    await db.exec(`update settings set value='11.0' where key='shop_lat'; update settings set value='78.0' where key='shop_lng'`);
  });
});

describe('haversine and zones', () => {
  it('known distance: 1 degree of latitude is about 111.19 km', async () => {
    const k = (await db.query<{ k: number }>(`select public.haversine_km(11,78,12,78) k`)).rows[0]!.k;
    expect(k).toBeGreaterThan(111.1);
    expect(k).toBeLessThan(111.3);
  });
  it('boundaries: exactly on a zone limit stays in that zone, a hair outside moves up, beyond the last zone is a lead', async () => {
    const p = { lat: 11.02, lng: 78.0 };
    const km = await kmFor(p.lat, p.lng);
    await setZones(km, km + 3, km + 6);
    expect((await save(U1, p.lat, p.lng)).zone).toBe('A'); // exactly on the limit
    await setZones(km - 0.001, km + 3, km + 6);
    expect((await save(U1, p.lat, p.lng)).zone).toBe('B'); // 0.001 km over A
    await setZones(km - 3, km - 2, km - 0.001);
    const out = await save(U1, p.lat, p.lng);
    expect(out.status).toBe('not_serviceable');
    expect(out.address_id).toBeUndefined();
    await setZones(3, 6, 10);
  });
  it('outside the last zone saves a lead and no address', async () => {
    const before = Number((await db.query<{ c: string }>(`select count(*) c from addresses where user_id=$1`, [U2])).rows[0]!.c);
    const r = await save(U2, 11.5, 78.0); // ~55 km
    expect(r.status).toBe('not_serviceable');
    expect(Number((await db.query<{ c: string }>(`select count(*) c from addresses where user_id=$1`, [U2])).rows[0]!.c)).toBe(before);
    const lead = (await db.query<{ phone: string; km: string }>(`select phone, km from leads where user_id=$1`, [U2])).rows[0]!;
    expect(lead.phone).toBe('+919666600002');
    expect(Number(lead.km)).toBeGreaterThan(50);
  });
  it('an in-range pin stores km and zone chosen by the server', async () => {
    const r = await save(U2, 11.01, 78.0); // ~1.1 km -> A
    expect(r).toMatchObject({ status: 'ok', zone: 'A' });
    const row = (await db.query<{ zone: string; km: string; user_id: string }>(`select zone, km, user_id from addresses where id=$1`, [r.address_id])).rows[0]!;
    expect(row.zone).toBe('A');
    expect(row.user_id).toBe(U2);
  });
});

describe('validation and permissions', () => {
  it('rejects a null pin and out-of-range values', async () => {
    await expect(save(U1, null, null)).rejects.toMatchObject({ message: expect.stringContaining('bad_pin') });
    await expect(save(U1, 91, 78)).rejects.toMatchObject({ message: expect.stringContaining('bad_pin') });
    await expect(save(U1, 11, 181)).rejects.toMatchObject({ message: expect.stringContaining('bad_pin') });
  });
  it('signed out gets login_required', async () => {
    await expect(asUser(null, () => db.query(`select public.save_address('h','v','l',11.01,78.0)`))).rejects.toMatchObject({ message: expect.stringContaining('login_required') });
  });
  it("a customer cannot insert an address row directly or change km, zone or owner", async () => {
    await asUser(U1, async () => {
      await expect(db.query(`insert into addresses (user_id, zone, km) values ($1,'A',0.1)`, [U1])).rejects.toMatchObject({ code: '42501' });
      await expect(db.query(`update addresses set zone='A', km=0 where user_id=$1`, [U1])).rejects.toMatchObject({ code: '42501' });
      await expect(db.query(`update addresses set user_id=$1`, [U1])).rejects.toMatchObject({ code: '42501' });
    });
  });
  it('a customer can still edit label and landmark of their own address', async () => {
    await asUser(U2, async () => {
      const r = await db.query(`update addresses set landmark='by the school' where user_id=$1`, [U2]);
      expect(r.affectedRows).toBeGreaterThan(0);
    });
  });
});

describe('zone_for_pin (M6.2 live line)', () => {
  const zfp = (lat: number, lng: number) =>
    asUser(U1, async () => (await db.query<{ r: { status: string; zone?: string; fee?: number; km: number } }>(`select public.zone_for_pin($1,$2) r`, [lat, lng])).rows[0]!.r);
  it('gives zone and fee for a pin without saving anything', async () => {
    const before = (await db.query<{ c: string }>(`select count(*) c from addresses`)).rows[0]!.c;
    const r = (await zfp(11.01, 78.0)) as { status: string; zone: string; fee: number };
    expect(r).toMatchObject({ status: 'ok', zone: 'A' });
    expect((await db.query<{ c: string }>(`select count(*) c from addresses`)).rows[0]!.c).toBe(before);
  });
  it('outside the last zone says not_serviceable and saves no lead', async () => {
    const before = (await db.query<{ c: string }>(`select count(*) c from leads`)).rows[0]!.c;
    expect(await zfp(11.5, 78.0)).toMatchObject({ status: 'not_serviceable' });
    expect((await db.query<{ c: string }>(`select count(*) c from leads`)).rows[0]!.c).toBe(before);
  });
  it('bad pins are refused', async () => {
    await expect(zfp(95, 78)).rejects.toMatchObject({ message: expect.stringContaining('bad_pin') });
  });
});

describe('my_addresses (M7.6)', () => {
  const mine = (sub: string) => asUser(sub, async () => (await db.query<{ r: { id: string; label: string; zone: string; village: string }[] }>(`select public.my_addresses() r`)).rows[0]!.r);
  it('returns only the caller\'s addresses, newest first, with zone', async () => {
    const a = await save(U1, 11.01, 78.0);
    const b = await save(U1, 11.02, 78.0);
    const rows = await mine(U1);
    expect(rows.map((r) => r.id)).toEqual([b.address_id, a.address_id, ...rows.slice(2).map((r) => r.id)].slice(0, rows.length));
    expect(rows[0]).toMatchObject({ zone: expect.any(String), village: 'Village' });
    const other = await mine(U2);
    expect(other.every((r) => !rows.some((x) => x.id === r.id))).toBe(true);
  });
  it('signed out gets login_required', async () => {
    await expect(asUser(null, () => db.query(`select public.my_addresses()`))).rejects.toMatchObject({ message: expect.stringContaining('login_required') });
  });
});
