// M4.4: the checks the product form runs before saving. save_product (database) enforces the same rules; this only gives quick messages.
export interface ProductDraft {
  name_ta: string; name_en: string; category_id: number | null; in_delivery: boolean;
  /** Distinct photos saved for the product. */
  photos: number;
  suppliers: { id: number; is_main: boolean }[];
  variants: { size_label: string; mrp: number; price: number }[];
}
export type ProductProblem = 'names_required' | 'no_sizes' | 'bad_price' | 'price_over_mrp' | 'dup_size' | 'supplier_main' | 'photos_needed';

export function validateProduct(p: ProductDraft): ProductProblem[] {
  const out = new Set<ProductProblem>();
  if (!p.name_ta.trim() || !p.name_en.trim()) out.add('names_required');
  if (p.variants.length === 0 || p.variants.some((v) => !v.size_label.trim())) out.add('no_sizes');
  const seen = new Set<string>();
  for (const v of p.variants) {
    const k = v.size_label.trim().toLowerCase();
    if (k && seen.has(k)) out.add('dup_size');
    seen.add(k);
    if (!(v.price > 0) || !(v.mrp > 0)) out.add('bad_price');
    else if (v.price > v.mrp) out.add('price_over_mrp');
  }
  if (p.suppliers.filter((s) => s.is_main).length !== 1) out.add('supplier_main');
  if (p.in_delivery && p.photos < 2) out.add('photos_needed');
  return [...out];
}

export function cleanAliases(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of list) {
    const k = a.trim().toLowerCase();
    if (k && !seen.has(k)) { seen.add(k); out.push(k); }
  }
  return out;
}
