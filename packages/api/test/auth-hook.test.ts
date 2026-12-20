// M2.4: the access-token hook and the new-user profile trigger, in PGlite.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const RIDER = '88888888-8888-8888-8888-888888888881';
const BLOCKED = '88888888-8888-8888-8888-888888888882';
const NOPROFILE = '88888888-8888-8888-8888-888888888883';
const NEWUSER = '88888888-8888-8888-8888-888888888884';

const hook = async (uid: string) =>
  (await db.query<{ r: { claims: Record<string, unknown> } }>(`select public.custom_access_token_hook($1::jsonb) r`, [JSON.stringify({ user_id: uid, claims: { sub: uid, role: 'authenticated' } })])).rows[0]!.r.claims;

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.query(`insert into auth.users (id, phone) values ($1,'+919333300001'), ($2,'+919333300002')`, [RIDER, BLOCKED]);
  await db.query(`update profiles set role='rider' where id=$1`, [RIDER]);
  await db.query(`update profiles set blocked=true where id=$1`, [BLOCKED]);
}, 120_000);

describe('custom access token hook', () => {
  it('copies the rider role into user_role and keeps the other claims', async () => {
    const c = await hook(RIDER);
    expect(c.user_role).toBe('rider');
    expect(c.blocked).toBe(false);
    expect(c.sub).toBe(RIDER);
  });
  it('a user without a profile is a customer', async () => {
    const c = await hook(NOPROFILE);
    expect(c.user_role).toBe('customer');
  });
  it('a blocked profile gets blocked=true', async () => {
    expect((await hook(BLOCKED)).blocked).toBe(true);
  });
  it('only the auth service may call it', async () => {
    const r = await db.query<{ a: boolean; b: boolean }>(
      `select has_function_privilege('supabase_auth_admin','public.custom_access_token_hook(jsonb)','execute') a,
              has_function_privilege('authenticated','public.custom_access_token_hook(jsonb)','execute') b`);
    expect(r.rows[0]).toEqual({ a: true, b: false });
  });
});

describe('new users', () => {
  it('get a customer profile automatically, with their phone', async () => {
    await db.query(`insert into auth.users (id, phone) values ($1,'+919333300009')`, [NEWUSER]);
    const r = await db.query<{ role: string; phone: string }>(`select role, phone from profiles where id=$1`, [NEWUSER]);
    expect(r.rows[0]).toEqual({ role: 'customer', phone: '+919333300009' });
  });
});

describe('phone format from Supabase Auth (stored without "+")', () => {
  it('the profile keeps the +91 form the app uses', async () => {
    const id = 'f9000000-0000-4000-8000-000000000001';
    await db.query(`insert into auth.users (id, phone) values ($1,'919333300010')`, [id]);
    const r = await db.query<{ phone: string }>(`select phone from profiles where id=$1`, [id]);
    expect(r.rows[0]!.phone).toBe('+919333300010');
  });
});
