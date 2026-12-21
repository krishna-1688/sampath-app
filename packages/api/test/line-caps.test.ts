// Security audit (22 Dec 2026, D-027): cart_quote is open to anyone and a 1500-line cart took ~2.8 s of database time.
// Carts are capped at 200 lines (merged), and internal search helpers are not callable from outside.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const U = 'de000000-0000-4000-8000-000000000001';
let ids: string[] = [];
const err = (p: Promise<unknown>) => p.then(() => 'ok', (e: Error) => e.message);

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  await db.exec(await readFile(SQL_DIR + 'demo/seed_demo.sql', 'utf8'));
  await db.query(`select public.make_slots(7)`);
  ids = (await db.query<{ id: string }>(`select id from variants where sku like 'DEMO-%' limit 300`)).rows.map((r) => r.id);
}, 300_000);

describe('cart size cap', () => {
  it('cart_quote refuses more than 200 lines, quickly', async () => {
    await db.exec('set role anon');
    const t0 = performance.now();
    const m = await err(db.query(`select public.cart_quote($1::jsonb)`, [JSON.stringify(ids.map((id) => ({ variant_id: id, qty: 1 })))]));
    await db.exec('reset role');
    expect(m).toBe('too_many_lines');
    expect(performance.now() - t0).toBeLessThan(500);
  });
  it('200 lines still quote', async () => {
    await db.exec('set role anon');
    const m = await err(db.query(`select public.cart_quote($1::jsonb)`, [JSON.stringify(ids.slice(0, 200).map((id) => ({ variant_id: id, qty: 1 })))]));
    await db.exec('reset role');
    expect(m).toBe('ok');
  });
  it('place_order refuses more than 200 lines', async () => {
    const addr = (await db.query<{ id: string }>(`select id from addresses where user_id = $1 limit 1`, [U])).rows[0]!.id;
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: U, user_role: 'customer' })]);
    await db.exec('set role authenticated');
    const m = await err(db.query(`select public.place_order($1, $2::jsonb, 'call', 'upi')`, [addr, JSON.stringify(ids.map((id) => ({ variant_id: id, qty: 1 })))]));
    await db.exec('reset role');
    expect(m).toBe('too_many_lines');
  });
});

describe('internal helpers are not callable from the app keys', () => {
  it.each(['correct_query(text)', 'expand_query(text)', 'query_words(text)', 'tamil_match(text,text,text,text)', 'bought_together_ids(uuid[],integer)', 'item_json(products)'])('%s', async (sig) => {
    const r = (await db.query<{ a: boolean; u: boolean }>(`select has_function_privilege('anon', 'public.${sig}', 'execute') a, has_function_privilege('authenticated', 'public.${sig}', 'execute') u`)).rows[0]!;
    expect(r).toEqual({ a: false, u: false });
  });
  it('the public functions that use them still work for anon', async () => {
    await db.exec('set role anon');
    const ok = await Promise.all([
      err(db.query(`select public.search_products('ponni rice')`)),
      err(db.query(`select public.search_suggest('pon')`)),
      err(db.query(`select public.bought_together($1, 8)`, [ids[0]])),
      err(db.query(`select public.cart_suggestions($1::uuid[], 8)`, [ids.slice(0, 3)])),
      err(db.query(`select public.category_listing(1)`)),
    ]);
    await db.exec('reset role');
    expect(ok).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
  });
});
