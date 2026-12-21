// M14.7f (design 12): the product page's "About this item" and photo strip need the description and detail photos (0051).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadDemoDatabase } from '../src';

const SQL_DIR = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
type Detail = { id: string; description: string | null; images: string[] };
const detail = async (id: string) => {
  await db.exec('set role anon');
  try { return (await db.query<{ r: Detail | null }>('select public.product_detail($1) r', [id])).rows[0]!.r; } finally { await db.exec('reset role'); }
};
let PID = '';

beforeAll(async () => {
  await loadDemoDatabase(db, (p) => readFile(SQL_DIR + p, 'utf8'));
  PID = (await db.query<{ id: string }>('select id from products where in_delivery order by name_en limit 1')).rows[0]!.id;
}, 120_000);

describe('product_detail with description and photos (0051)', () => {
  it('returns the description, and null when there is none', async () => {
    await db.query('update products set description = null where id = $1', [PID]);
    expect((await detail(PID))!.description).toBeNull();
    await db.query(`update products set description = 'Cold-pressed sesame oil.' where id = $1`, [PID]);
    expect((await detail(PID))!.description).toBe('Cold-pressed sesame oil.');
  });
  it('returns the detail photos in their order, and an empty list when there are none', async () => {
    await db.query('delete from product_images where product_id = $1', [PID]);
    expect((await detail(PID))!.images).toEqual([]);
    await db.query(`insert into product_images (product_id, kind, url, sort) values ($1,'detail','b.webp',2),($1,'detail','a.webp',1),($1,'thumb','t.webp',0)`, [PID]);
    expect((await detail(PID))!.images).toEqual(['a.webp', 'b.webp']);
  });
  it('still hides products that are not sold for delivery', async () => {
    await db.query('update products set in_delivery = false where id = $1', [PID]);
    expect(await detail(PID)).toBeNull();
    await db.query('update products set in_delivery = true where id = $1', [PID]);
  });
});
