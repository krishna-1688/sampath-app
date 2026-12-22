import { RpcError, type RpcPort } from './port';

export const CATALOGUE_CODES = ['not_allowed', 'names_required', 'no_sizes', 'bad_price', 'price_over_mrp', 'dup_size', 'supplier_main', 'photos_needed', 'size_in_use', 'dup_sku', 'bad_category',
  'no_such_product', 'too_deep', 'no_such_parent', 'no_such_category', 'category_in_use', 'has_children', 'no_such_size', 'name_required', 'no_such_supplier', 'bad_url'] as const;
export type CatalogueCode = (typeof CATALOGUE_CODES)[number] | 'unknown';

export class CatalogueError extends Error {
  constructor(public code: CatalogueCode, message: string, /** For import: the 1-based row that failed. */ public row?: number) { super(message); this.name = 'CatalogueError'; }
}
const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
  try { return await fn(); } catch (e) {
    const m = e instanceof RpcError ? e.message : String(e);
    const row = /@(\d+)\s*$/.exec(m)?.[1];
    throw new CatalogueError(CATALOGUE_CODES.find((c) => m.includes(c)) ?? 'unknown', m, row ? Number(row) : undefined);
  }
};

export interface ProductVariantInput { id?: string; size_label: string; mrp: number; price: number; sku?: string | null; barcode?: string | null; max_qty?: number; sort?: number }
export interface ProductInput {
  id?: string; name_ta: string; name_en: string; brand?: string | null; aliases?: string[]; category_id: number | null; description?: string | null; shelf?: string | null;
  in_delivery?: boolean; daily_price?: boolean; suppliers: { id: number; is_main: boolean }[]; variants: ProductVariantInput[];
}
export interface ListedProduct {
  id: string; name_ta: string; name_en: string; brand: string | null; category_id: number | null; in_delivery: boolean; daily_price: boolean; updated_at: string; updated_by: string | null; photos: number;
  variants: { id: string; size_label: string; price: number; mrp: number; stock: number | null; low_at: number | null; available: boolean }[];
}
export interface ProductQuery { category?: number | null; supplier?: number | null; filter?: 'all' | 'low' | 'hidden'; q?: string | null; limit?: number; offset?: number }
export interface AdminCategory { id: number; parent_id: number | null; name_ta: string; name_en: string; sort: number; image: string | null; products: number }
export interface ProductForm {
  product: { id: string; name_ta: string; name_en: string; brand: string | null; aliases: string[]; category_id: number | null; description: string | null; shelf: string | null; in_delivery: boolean; daily_price: boolean; updated_at: string; updated_by: string | null };
  variants: { id: string; size_label: string; mrp: number; price: number; sku: string | null; barcode: string | null; max_qty: number; sort: number }[];
  suppliers: { id: number; name: string; is_main: boolean }[];
  images: { id: number; variant_id: string | null; kind: 'thumb' | 'detail'; url: string; sort: number }[];
}
export interface Supplier { id: number; name: string; phone: string | null; visit_day: string | null; lead_days: number | null; delayed: boolean; notes: string | null; items: number }
export interface DailyPriceItem { variant_id: string; product_id: string; name_ta: string; name_en: string; size_label: string; price: number; mrp: number; updated_at: string }

/** Catalogue admin: every write goes through an owner-only database function (M4). */
export function catalogueApi(port: RpcPort) {
  return {
    products: (q: ProductQuery) => wrap(() => port.rpc<{ total: number; rows: ListedProduct[] }>('admin_products', { p: { category: q.category ?? null, supplier: q.supplier ?? null, filter: q.filter ?? 'all', q: q.q ?? null, limit: q.limit ?? 50, offset: q.offset ?? 0 } })),
    product: (id: string) => wrap(() => port.rpc<ProductForm>('admin_product', { p_id: id })),
    saveProduct: (p: ProductInput) => wrap(() => port.rpc<string>('save_product', { p })),
    categories: () => wrap(() => port.rpc<AdminCategory[]>('admin_categories', {})),
    saveCategory: (p: { id?: number; name_ta: string; name_en: string; parent_id?: number | null; sort?: number; image?: string | null }) => wrap(() => port.rpc<number>('save_category', { p })),
    deleteCategory: (id: number) => wrap(() => port.rpc<boolean>('delete_category', { p_id: id })),
    reorderCategories: (ids: number[]) => wrap(() => port.rpc<void>('reorder_categories', { p_ids: ids })),
    dailyPrices: () => wrap(() => port.rpc<DailyPriceItem[]>('daily_price_items', {})),
    savePrices: (rows: { variant_id: string; price: number }[]) => wrap(() => port.rpc<number>('save_prices', { p_rows: rows })),
    importProducts: (rows: ProductInput[]) => wrap(() => port.rpc<number>('import_products', { p_products: rows })),
    addImages: (productId: string, variantId: string | null, thumb: string, detail: string) => wrap(() => port.rpc<number[]>('add_product_images', { p_product: productId, p_variant: variantId, p_thumb: thumb, p_detail: detail })),
    reorderImages: (productId: string, firstIds: number[]) => wrap(() => port.rpc<void>('reorder_product_images', { p_product: productId, p_first_ids: firstIds })),
    deleteImage: (id: number) => wrap(() => port.rpc<number>('delete_product_image', { p_id: id })),
    suppliers: () => wrap(() => port.rpc<Supplier[]>('list_suppliers', {})),
    saveSupplier: (p: { id?: number; name: string; phone?: string | null; visit_day?: string | null; lead_days?: number | null; notes?: string | null }) => wrap(() => port.rpc<number>('save_supplier', { p })),
    setSupplierDelayed: (id: number, delayed: boolean) => wrap(() => port.rpc<number>('mark_supplier_delayed', { p_supplier_id: id, p_delayed: delayed })),
  };
}

export type CatalogueApi = ReturnType<typeof catalogueApi>;
