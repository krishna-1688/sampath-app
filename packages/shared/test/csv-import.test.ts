import { describe, expect, it } from 'vitest';
import { parseCsv, parseProductCsv } from '../src/csv-import';

const cats = [{ id: 1, name_ta: 'மளிகை', name_en: 'Grocery' }, { id: 2, name_ta: 'அரிசி', name_en: 'Rice' }];
const H = 'Tamil name,English name,Aliases,Category,Pack size,Price,MRP,Barcode,Shelf';
const run = (body: string, o: { bom?: boolean } = {}) => parseProductCsv((o.bom ? '\uFEFF' : '') + H + '\n' + body, { categories: cats, supplierId: 7 });

describe('parseCsv', () => {
  it('handles quoted commas, doubled quotes and newlines inside quotes, and CRLF', () => {
    expect(parseCsv('a,"b,c","say ""hi""","x\ny"\r\n1,2,3,4')).toEqual([['a', 'b,c', 'say "hi"', 'x\ny'], ['1', '2', '3', '4']]);
  });
  it('ignores a trailing blank line and keeps Tamil intact, with or without a BOM', () => {
    expect(parseCsv('அரிசி,Rice\n')).toEqual([['அரிசி', 'Rice']]);
    expect(parseCsv('\uFEFFஅரிசி,Rice')).toEqual([['அரிசி', 'Rice']]);
  });
});

describe('parseProductCsv (M4.8)', () => {
  it('turns rows into products with the chosen supplier as main', () => {
    const r = run('பொன்னி,Ponni Rice,arisi;Rice,Rice,1 kg,65,70,8901,A1');
    expect(r.errors).toEqual([]);
    expect(r.products).toEqual([{ name_ta: 'பொன்னி', name_en: 'Ponni Rice', aliases: ['arisi', 'rice'], category_id: 2, shelf: 'A1', in_delivery: false,
      suppliers: [{ id: 7, is_main: true }], variants: [{ size_label: '1 kg', mrp: 70, price: 65, barcode: '8901' }] }]);
  });
  it('rows with the same English name become one product with several sizes', () => {
    const r = run('பொன்னி,Ponni Rice,,Rice,1 kg,65,70,,A1\nபொன்னி,Ponni Rice,,Rice,5 kg,310,340,,A1');
    expect(r.products).toHaveLength(1);
    expect(r.products[0]!.variants.map((v) => v.size_label)).toEqual(['1 kg', '5 kg']);
  });
  it('reads with a BOM and a quoted comma in a name', () => {
    const r = run('"தால், பருப்பு","Dal, Toor",,Grocery,500 g,60,65,,B2', { bom: true });
    expect(r.errors).toEqual([]);
    expect(r.products[0]!.name_en).toBe('Dal, Toor');
  });
  it('lists every problem row with its row number (the header is row 1), and imports nothing', () => {
    const r = run('a,A,,Rice,1 kg,80,70,,\n,B,,Rice,1 kg,5,5,,\nc,C,,Nowhere,1 kg,5,5,,\nd,D,,Rice,1 kg,abc,5,,\ne,E,,Rice,,5,5,,');
    expect(r.errors).toEqual([{ row: 2, code: 'price_over_mrp' }, { row: 3, code: 'names_required' }, { row: 4, code: 'unknown_category' }, { row: 5, code: 'bad_price' }, { row: 6, code: 'no_sizes' }]);
    expect(r.products).toEqual([]);
  });
  it('a duplicated size inside one product is a row error', () => {
    const r = run('a,A,,Rice,1 kg,5,5,,\na,A,,Rice,1 KG,5,5,,');
    expect(r.errors).toEqual([{ row: 3, code: 'dup_size' }]);
  });
  it('a file with the wrong header, or no rows, is refused with one error', () => {
    expect(parseProductCsv('x,y\n1,2', { categories: cats, supplierId: 7 }).errors).toEqual([{ row: 1, code: 'bad_header' }]);
    expect(parseProductCsv(H, { categories: cats, supplierId: 7 }).errors).toEqual([{ row: 1, code: 'no_rows' }]);
  });
  it('prices with commas or a rupee sign are understood', () => {
    expect(run('a,A,,Rice,1 kg,"1,200","1,300",,').products[0]!.variants[0]).toMatchObject({ price: 1200, mrp: 1300 });
    expect(run('a,A,,Rice,1 kg,₹65,₹70,,').errors).toEqual([]);
  });
  it('MRP missing means the price is the MRP', () => {
    expect(run('a,A,,Rice,1 kg,65,,,').products[0]!.variants[0]).toMatchObject({ price: 65, mrp: 65 });
  });
});
