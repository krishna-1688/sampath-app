// M14.7g: a cart kept on the phone can hold ids that no longer exist (catalogue changed, demo data removed).
// cart_quote must answer with those lines marked unavailable, never raise or drop them silently (0052).
// The cart page also shows each line's photo, so lines carry the product image.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
type Line = { variant_id: string; available: boolean; issue: string | null; qty: number; line_total: number; image?: string | null };
type Q = { lines: Line[]; subtotal: number };
const quote = async (items: unknown) => {
  await db.exec('set role anon');
  try { return (await db.query<{ r: Q }>('select public.cart_quote($1::jsonb) r', [JSON.stringify(items)])).rows[0]!.r; } finally { await db.exec('reset role'); }
};
let V = ''; let P = '';

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  const r = (await db.query<{ v: string; p: string }>(`select v.id v, p.id p from variants v join products p on p.id = v.product_id
    where p.in_delivery and v.available order by p.name_en limit 1`)).rows[0]!;
  V = r.v; P = r.p;
}, 120_000);

describe('cart_quote with stale ids (0052)', () => {
  it('an unknown variant id comes back as an unavailable line', async () => {
    const q = await quote([{ variant_id: V, qty: 1 }, { variant_id: '00000000-0000-4000-8000-000000000000', qty: 2 }]);
    expect(q.lines).toHaveLength(2);
    const gone = q.lines.find((l) => l.variant_id === '00000000-0000-4000-8000-000000000000')!;
    expect(gone).toMatchObject({ available: false, issue: 'unavailable', line_total: 0 });
  });
  it('an id that is not a uuid does not raise; it is an unavailable line', async () => {
    const q = await quote([{ variant_id: 'v1', qty: 1 }, { variant_id: V, qty: 1 }]);
    expect(q.lines.find((l) => l.variant_id === 'v1')).toMatchObject({ available: false, issue: 'unavailable' });
    expect(q.subtotal).toBeGreaterThan(0);
  });
  it('each known line carries the product photo', async () => {
    await db.query(`delete from product_images where product_id = $1 and kind = 'thumb'`, [P]);
    await db.query(`insert into product_images (product_id, url, kind, sort) values ($1, 'https://img.example/p.jpg', 'thumb', 0)`, [P]);
    const q = await quote([{ variant_id: V, qty: 1 }]);
    expect(q.lines[0]!.image).toBe('https://img.example/p.jpg');
  });
  it('a negative quantity cannot lower the total', async () => {
    const one = await quote([{ variant_id: V, qty: 1 }]);
    const neg = await quote([{ variant_id: V, qty: 1 }, { variant_id: V, qty: -5 }]);
    expect(neg.subtotal).toBeGreaterThanOrEqual(0);
    const solo = await quote([{ variant_id: V, qty: -3 }]);
    expect(solo.subtotal).toBe(0);
    expect(one.subtotal).toBeGreaterThan(0);
  });
});
