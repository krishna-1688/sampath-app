// OQ-31 (0056): the shop's own position, so save_address can work out distance and zone. pgTAP twin: supabase/tests/shop_location.test.sql.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const ME = 'd0000000-0000-4000-8000-000000000056';
const migrate = async () => db.exec(await readFile(SQL_DIR + 'migrations/0056_shop_location.sql', 'utf8'));
const pin = async () => Object.fromEntries((await db.query<{ key: string; v: string | null }>(`select key, value #>> '{}' v from settings where key in ('shop_lat','shop_lng')`)).rows.map((r) => [r.key, r.v]));
const set = (lat: string, lng: string) => db.query(`update settings set value = case key when 'shop_lat' then $1::jsonb else $2::jsonb end where key in ('shop_lat','shop_lng')`, [lat, lng]);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.query(`insert into auth.users (id, phone) values ($1, '+919666600056')`, [ME]);
}, 120_000);
beforeEach(() => set('null', 'null'));

describe('0056 shop location', () => {
  it('fills the empty shop position', async () => {
    await migrate();
    expect(await pin()).toEqual({ shop_lat: '11.1885845', shop_lng: '78.869925' });
  });
  it('leaves a position the owner already set alone', async () => {
    await set('11.5', '78.5');
    await migrate();
    expect(await pin()).toEqual({ shop_lat: '11.5', shop_lng: '78.5' });
  });
  it('never mixes: with only one half set by the owner, neither half is touched', async () => {
    await set('11.5', 'null');
    await migrate();
    expect(await pin()).toEqual({ shop_lat: '11.5', shop_lng: null });
  });
  it('an address next to the shop can then be saved, one in Chennai cannot', async () => {
    await migrate();
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: ME })]);
    await db.exec('set role authenticated');
    try {
      const save = async (lat: number, lng: number) => (await db.query<{ r: { status: string } }>(`select public.save_address('home','Siruvachur','near temple',$1,$2) r`, [lat, lng])).rows[0]!.r;
      expect(await save(11.19, 78.87)).toMatchObject({ status: 'ok' });
      expect(await save(13.08, 80.27)).toMatchObject({ status: 'not_serviceable' });
    } finally { await db.exec('reset role'); }
  });
});
