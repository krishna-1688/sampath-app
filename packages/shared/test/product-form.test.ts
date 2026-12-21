import { describe, expect, it } from 'vitest';
import { cleanAliases, validateProduct, type ProductDraft } from '../src/product-form';

const ok = (): ProductDraft => ({ name_ta: 'அரிசி', name_en: 'Rice', category_id: 1, in_delivery: false, photos: 0,
  suppliers: [{ id: 1, is_main: true }], variants: [{ size_label: '1 kg', mrp: 70, price: 65 }] });

describe('validateProduct (M4.4, mirrors save_product)', () => {
  it('a good product has no problems', () => { expect(validateProduct(ok())).toEqual([]); });
  it('needs both names', () => {
    expect(validateProduct({ ...ok(), name_ta: ' ' })).toContain('names_required');
    expect(validateProduct({ ...ok(), name_en: '' })).toContain('names_required');
  });
  it('needs a size, a price above zero, and a price at or under the MRP', () => {
    expect(validateProduct({ ...ok(), variants: [] })).toContain('no_sizes');
    expect(validateProduct({ ...ok(), variants: [{ size_label: '1', mrp: 5, price: 0 }] })).toContain('bad_price');
    expect(validateProduct({ ...ok(), variants: [{ size_label: '1', mrp: 5, price: 6 }] })).toContain('price_over_mrp');
    expect(validateProduct({ ...ok(), variants: [{ size_label: '1', mrp: 5, price: 5 }] })).toEqual([]);
  });
  it('refuses duplicate size labels, ignoring case and spaces', () => {
    expect(validateProduct({ ...ok(), variants: [{ size_label: '1 kg', mrp: 5, price: 5 }, { size_label: ' 1 KG', mrp: 5, price: 5 }] })).toContain('dup_size');
  });
  it('needs exactly one main supplier', () => {
    expect(validateProduct({ ...ok(), suppliers: [] })).toContain('supplier_main');
    expect(validateProduct({ ...ok(), suppliers: [{ id: 1, is_main: true }, { id: 2, is_main: true }] })).toContain('supplier_main');
    expect(validateProduct({ ...ok(), suppliers: [{ id: 1, is_main: true }, { id: 2, is_main: false }] })).toEqual([]);
  });
  it('showing in the app needs two photos', () => {
    expect(validateProduct({ ...ok(), in_delivery: true, photos: 1 })).toContain('photos_needed');
    expect(validateProduct({ ...ok(), in_delivery: true, photos: 2 })).toEqual([]);
    expect(validateProduct({ ...ok(), in_delivery: false, photos: 0 })).toEqual([]);
  });
  it('lists every problem, once each', () => {
    expect(validateProduct({ ...ok(), name_en: '', variants: [], suppliers: [] })).toEqual(['names_required', 'no_sizes', 'supplier_main']);
  });
});

describe('cleanAliases', () => {
  it('lower-cases, trims, removes blanks and duplicates, keeps Tamil and the first spelling order', () => {
    expect(cleanAliases(['Arisi', ' ARISI ', '', 'பச்சரிசி', 'rice'])).toEqual(['arisi', 'பச்சரிசி', 'rice']);
  });
});
