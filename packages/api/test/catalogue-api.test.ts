import { describe, expect, it } from 'vitest';
import { catalogueApi, CatalogueError } from '../src/catalogue';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('catalogueApi (M4)', () => {
  it('calls each function with the right arguments', async () => {
    const calls: unknown[] = [];
    const api = catalogueApi(port((n, a) => (calls.push([n, a]), n === 'import_products' ? 2 : 'x')));
    await api.products({ category: 3, filter: 'low', q: 'rice', limit: 20, offset: 40 });
    await api.product('p1');
    await api.saveProduct({ name_en: 'A' } as never);
    await api.categories();
    await api.saveCategory({ name_ta: 'a', name_en: 'b' });
    await api.deleteCategory(4);
    await api.reorderCategories([3, 1, 2]);
    await api.dailyPrices();
    await api.savePrices([{ variant_id: 'v', price: 5 }]);
    expect(await api.importProducts([{ name_en: 'A' } as never])).toBe(2);
    await api.suppliers();
    await api.saveSupplier({ name: 'S' });
    await api.setSupplierDelayed(2, true);
    expect(calls).toEqual([
      ['admin_products', { p: { category: 3, supplier: null, filter: 'low', q: 'rice', limit: 20, offset: 40 } }],
      ['admin_product', { p_id: 'p1' }], ['save_product', { p: { name_en: 'A' } }], ['admin_categories', {}],
      ['save_category', { p: { name_ta: 'a', name_en: 'b' } }], ['delete_category', { p_id: 4 }], ['reorder_categories', { p_ids: [3, 1, 2] }],
      ['daily_price_items', {}], ['save_prices', { p_rows: [{ variant_id: 'v', price: 5 }] }], ['import_products', { p_products: [{ name_en: 'A' }] }],
      ['list_suppliers', {}], ['save_supplier', { p: { name: 'S' } }], ['mark_supplier_delayed', { p_supplier_id: 2, p_delayed: true }]]);
  });
  it('defaults: all filter, 50 per page', async () => {
    const calls: unknown[] = [];
    await catalogueApi(port((n, a) => (calls.push(a), { total: 0, rows: [] }))).products({});
    expect(calls[0]).toEqual({ p: { category: null, supplier: null, filter: 'all', q: null, limit: 50, offset: 0 } });
  });
  it('errors keep their code, and an import error names the row', async () => {
    const api = catalogueApi(port(() => { throw new RpcError('save_product', 'price_over_mrp', 'P0001'); }));
    await expect(api.saveProduct({} as never)).rejects.toMatchObject({ code: 'price_over_mrp' });
    const imp = catalogueApi(port(() => { throw new RpcError('import_products', 'price_over_mrp@3', 'P0001'); }));
    await expect(imp.importProducts([])).rejects.toMatchObject({ code: 'price_over_mrp', row: 3 });
    await expect(catalogueApi(port(() => { throw new Error('x'); })).savePrices([])).rejects.toBeInstanceOf(CatalogueError);
  });
});

describe('catalogueApi photos (M4.5)', () => {
  it('adds, reorders and deletes photos', async () => {
    const calls: unknown[] = [];
    const api = catalogueApi(port((n, a) => (calls.push([n, a]), n === 'add_product_images' ? [1, 2] : 2)));
    expect(await api.addImages('p', null, 't', 'd')).toEqual([1, 2]);
    await api.reorderImages('p', [5, 3]);
    expect(await api.deleteImage(7)).toBe(2);
    expect(calls).toEqual([['add_product_images', { p_product: 'p', p_variant: null, p_thumb: 't', p_detail: 'd' }], ['reorder_product_images', { p_product: 'p', p_first_ids: [5, 3] }], ['delete_product_image', { p_id: 7 }]]);
  });
});
