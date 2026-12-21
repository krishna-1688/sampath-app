// M4.8: reads the shop's product spreadsheet (CSV). Pure: no files, no network.

/** Splits CSV text into rows of cells. Handles quotes, doubled quotes, commas and line breaks inside quotes, CRLF, and a BOM. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

export interface ImportCategory { id: number; name_ta: string; name_en: string }
export interface ImportProduct {
  name_ta: string; name_en: string; aliases: string[]; category_id: number | null; shelf?: string; in_delivery: false;
  suppliers: { id: number; is_main: true }[];
  variants: { size_label: string; mrp: number; price: number; barcode?: string }[];
}
export type ImportErrorCode = 'bad_header' | 'no_rows' | 'names_required' | 'unknown_category' | 'bad_price' | 'price_over_mrp' | 'no_sizes' | 'dup_size';
export interface ImportResult { products: ImportProduct[]; errors: { row: number; code: ImportErrorCode }[] }

const HEADER = ['tamil name', 'english name', 'aliases', 'category', 'pack size', 'price', 'mrp', 'barcode', 'shelf'];
const num = (s: string): number | null => {
  const t = s.replace(/[₹,\s]/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

/** Everything or nothing: any row problem returns the full list of problems and no products. Row 1 is the header. */
export function parseProductCsv(text: string, o: { categories: ImportCategory[]; supplierId: number }): ImportResult {
  const rows = parseCsv(text);
  const head = (rows[0] ?? []).map((x) => x.trim().toLowerCase());
  if (head.length < HEADER.length || HEADER.some((h, i) => head[i] !== h)) return { products: [], errors: [{ row: 1, code: 'bad_header' }] };
  if (rows.length < 2) return { products: [], errors: [{ row: 1, code: 'no_rows' }] };
  const errors: ImportResult['errors'] = [];
  const byName = new Map<string, ImportProduct>();
  const find = (name: string) => { const k = name.trim().toLowerCase(); return o.categories.find((c) => c.name_en.toLowerCase() === k || c.name_ta.toLowerCase() === k); };

  rows.slice(1).forEach((r, i) => {
    const row = i + 2;
    const [ta = '', en = '', alias = '', cat = '', size = '', priceS = '', mrpS = '', barcode = '', shelf = ''] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (r[k] ?? '').trim());
    const fail = (code: ImportErrorCode) => { errors.push({ row, code }); };
    if (!ta || !en) return fail('names_required');
    let category_id: number | null = null;
    if (cat) { const c = find(cat); if (!c) return fail('unknown_category'); category_id = c.id; }
    if (!size) return fail('no_sizes');
    const price = num(priceS);
    let mrp = num(mrpS);
    if (price === null || Number.isNaN(price) || price <= 0 || Number.isNaN(mrp)) return fail('bad_price');
    if (mrp === null) mrp = price;
    if (price > mrp) return fail('price_over_mrp');
    const key = en.toLowerCase();
    let p = byName.get(key);
    if (!p) {
      p = { name_ta: ta, name_en: en, aliases: [...new Set(alias.split(';').map((a) => a.trim().toLowerCase()).filter(Boolean))], category_id, ...(shelf ? { shelf } : {}), in_delivery: false,
        suppliers: [{ id: o.supplierId, is_main: true }], variants: [] };
      byName.set(key, p);
    }
    if (p.variants.some((v) => v.size_label.toLowerCase() === size.toLowerCase())) return fail('dup_size');
    p.variants.push({ size_label: size, mrp, price, ...(barcode ? { barcode } : {}) });
  });
  return errors.length > 0 ? { products: [], errors } : { products: [...byName.values()], errors: [] };
}
