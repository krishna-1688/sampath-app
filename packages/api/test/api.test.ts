// TODO(M2.6): these tests need supabase/migrations + seed from M2.6; skipped until then. Remove .skip in M2.6.
// Integration test: the typed API against the real migrations + seed, running in PGlite (no Docker, no Supabase).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { discovery, pgliteAdapter, loadDemoDatabase, SIGNATURES, withTiming, type RpcCall, type Item } from '../src';
import { setQty, type Cart } from '@sampath/shared';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const port = pgliteAdapter(db);
const calls: RpcCall[] = [];
const api = discovery(withTiming(port, c => calls.push(c)));
let demoUser = '';

beforeAll(async () => {
  await loadDemoDatabase(db, p => readFile(SQL_DIR + p, 'utf8'));
  demoUser = (await db.query<{ id: string }>(`select id from profiles order by phone limit 1`)).rows[0].id;
  await port.signIn(demoUser);
}, 120_000);

const names = (items: Item[]) => items.map(i => i.name_en);
const firstVariant = (i: Item) => i.variants.find(v => v.available)!;
const add = (cart: Cart, i: Item, qty = 1) => setQty(cart, { variantId: firstVariant(i).id, productId: i.id }, qty);

describe.skip('adapter', () => {
  it('every signature matches a function in the database', async () => {
    for (const [fn, args] of Object.entries(SIGNATURES)) {
      const r = await db.query<{ args: string }>(
        `select pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = $1`, [fn]);
      expect(r.rows.length, fn).toBe(1);
      for (const a of Object.keys(args)) expect(r.rows[0].args, `${fn}.${a}`).toContain(a);
    }
  });
  it('rejects unknown functions and arguments', async () => {
    await expect(port.rpc('drop_everything', {})).rejects.toThrow(/unknown function/);
    await expect(port.rpc('search_products', { q: 'x', evil: 1 })).rejects.toThrow(/unknown argument/);
  });
});

describe.skip('search', () => {
  it('finds milk for the Tamil word paal, milk first', async () => {
    const r = await api.search('paal');
    expect(r.items[0].name_en).toMatch(/Milk/);
    expect(r.count).toBeGreaterThan(0);
  });
  it('labels a corrected typo', async () => {
    const r = await api.search('choclate');
    expect(r.corrected).toBe(true);
    expect(r.showing_for).toBe('chocolate');
  });
  it('offers "ask the shop" when nothing matches', async () => {
    const r = await api.search('xyzqwe');
    expect(r.items).toEqual([]);
    expect(r.can_request).toBe(true);
    expect(await api.requestProduct('xyzqwe')).toBeGreaterThan(0);
  });
  it('suggests while typing and returns an empty shape for blank input', async () => {
    expect((await api.suggest('par')).products.length).toBeGreaterThan(0);
    expect(await api.suggest('  ')).toMatchObject({ products: [], categories: [] });
  });
});

describe.skip('catalogue and recommendations', () => {
  it('sorts a category by price', async () => {
    const items = await api.category(1, 'price_low');
    const prices = items.filter(i => i.available).map(i => Math.min(...i.variants.map(v => v.price)));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
  it('suggests dal companions for toor dal', async () => {
    const dal = (await api.search('toor dal')).items[0];
    const bt = names(await api.boughtTogether(dal.id));
    expect(bt.length).toBeGreaterThan(2);
    expect(bt).not.toContain(dal.name_en);
    expect((await api.similar(dal.id)).every(i => i.id !== dal.id)).toBe(true);
    expect((await api.product(dal.id))?.name_en).toBe(dal.name_en);
  });
  it('records a view and shows it in recently viewed', async () => {
    const egg = (await api.search('eggs')).items[0];
    await api.logView(egg.id);
    expect(names(await api.recentlyViewed())[0]).toBe(egg.name_en);
  });
  it('builds a home feed with buy-again for a returning customer', async () => {
    const feed = await api.homeFeed('A');
    const kinds = feed.map(s => s.kind);
    expect(kinds).toContain('buy_again');
    expect(kinds).not.toContain('kit_rail'); // the Pongal kit has no items yet, so it is hidden
    expect(feed.find(s => s.title_en === 'For Perambalur town')).toBeUndefined();
    expect((await api.homeFeed('C')).some(s => s.title_en === 'For Perambalur town')).toBe(true);
  });
});

describe.skip('cart quote', () => {
  it('prices on the server, applies the oil promotion and suggests fillers for the free-delivery gap', async () => {
    const oil = (await api.search('gingelly oil')).items[0];
    const rice = (await api.search('ponni rice')).items[0];
    let cart: Cart = add([], oil, 1);
    cart = add(cart, rice, 1);
    const q = await api.quote(cart, 'B');
    expect(q.lines).toHaveLength(2);
    expect(q.promotions.some(p => /oil/i.test(p.title_en))).toBe(true);
    expect(q.total).toBeCloseTo(q.subtotal - q.promo_discount + q.delivery_fee, 2);
    if (q.free_delivery_gap > 0) {
      const f = await api.fillers(q.free_delivery_gap, cart);
      for (const i of f) expect(i.variants.find(v => v.id === i.suggested_variant_id)!.price).toBeGreaterThanOrEqual(q.free_delivery_gap);
    }
  });
  it('flags unavailable items instead of charging for them', async () => {
    const paneer = (await db.query<{ id: string; v: string }>(
      `select p.id, v.id v from products p join variants v on v.product_id = p.id where p.name_en = 'Paneer' limit 1`)).rows[0];
    const q = await api.quote([{ variantId: paneer.v, productId: paneer.id, qty: 1 }], 'A');
    expect(q.lines[0].issue).toBe('unavailable');
    expect(q.subtotal).toBe(0);
    expect(q.below_min).toBe(true);
  });
  it('stays fast enough for a phone on 4G (each call under 150 ms here)', () => {
    const slow = calls.filter(c => c.ms > 150 && c.fn !== 'home_feed');
    expect(slow.map(c => `${c.fn} ${c.ms.toFixed(0)}ms`)).toEqual([]);
  });
});
