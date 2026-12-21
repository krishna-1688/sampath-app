// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import type { ProductForm } from '@sampath/api';
import { ProductFormPage, type ProductFormPageProps } from './products.form';

afterEach(cleanup);
const f = t('en').admin.catalogue.form;
const err = t('en').admin.catalogue.err as Record<string, string>;
const existing: ProductForm = {
  product: { id: 'p1', name_ta: 'அரிசி', name_en: 'Rice', brand: 'Ponni', aliases: ['arisi'], category_id: 2, description: null, shelf: 'A1', in_delivery: true, daily_price: false, updated_at: '2027-01-02T05:00:00Z', updated_by: 'u' },
  variants: [{ id: 'v1', size_label: '1 kg', mrp: 70, price: 65, sku: 'R1', barcode: null, max_qty: 10, sort: 0 }],
  suppliers: [{ id: 9, name: 'Sri Traders', is_main: true }], images: [] };
const mk = (over: Partial<ProductFormPageProps> = {}) => {
  const p: ProductFormPageProps = { lang: 'en', data: null, photos: 0, categories: [{ id: 2, parent_id: null, name_ta: 'அ', name_en: 'Grocery', sort: 1, image: null, products: 1 }],
    suppliers: [{ id: 9, name: 'Sri Traders', phone: null, visit_day: null, lead_days: null, delayed: false, notes: null, items: 1 }, { id: 10, name: 'Other Co', phone: null, visit_day: null, lead_days: null, delayed: false, notes: null, items: 0 }],
    busy: false, error: null, saved: false, onSave: vi.fn(), backHref: '/products', photoSlot: <div>PHOTOS</div>, ...over };
  render(<ProductFormPage {...p} />);
  return p;
};
const fillNew = () => {
  fireEvent.change(screen.getByLabelText(f.nameTa), { target: { value: 'அரிசி' } });
  fireEvent.change(screen.getByLabelText(f.nameEn), { target: { value: 'Rice' } });
  fireEvent.change(screen.getByLabelText(`${f.size} 1`), { target: { value: '1 kg' } });
  fireEvent.change(screen.getByLabelText(`${f.mrp} 1`), { target: { value: '70' } });
  fireEvent.change(screen.getByLabelText(`${f.price} 1`), { target: { value: '65' } });
  fireEvent.change(screen.getByLabelText(f.chooseSupplier), { target: { value: '9' } });
};

describe('ProductFormPage (design A5)', () => {
  it('a new product starts with one empty size and a New title', () => {
    mk();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(f.newTitle);
    expect(screen.getByLabelText(`${f.size} 1`)).toBeTruthy();
  });
  it('saves a new product with cleaned aliases, numbers, and the main supplier', () => {
    const p = mk();
    fillNew();
    fireEvent.change(screen.getByLabelText(f.aliases), { target: { value: 'Arisi, ARISI , ,பச்சரிசி' } });
    fireEvent.change(screen.getByLabelText(f.shelf), { target: { value: 'A1' } });
    fireEvent.click(screen.getByRole('button', { name: f.save }));
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ name_ta: 'அரிசி', name_en: 'Rice', aliases: ['arisi', 'பச்சரிசி'], shelf: 'A1', in_delivery: false,
      suppliers: [{ id: 9, is_main: true }], variants: [expect.objectContaining({ size_label: '1 kg', mrp: 70, price: 65 })] }));
    expect((p.onSave as ReturnType<typeof vi.fn>).mock.calls[0]![0].id).toBeUndefined();
  });
  it('shows every problem and does not save when something is wrong', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: f.save }));
    const text = screen.getByRole('alert').textContent!;
    expect(text).toContain(err.names_required);
    expect(text).toContain(err.no_sizes);
    expect(text).toContain(err.supplier_main);
    expect(p.onSave).not.toHaveBeenCalled();
  });
  it('refuses a price over the MRP', () => {
    const p = mk();
    fillNew();
    fireEvent.change(screen.getByLabelText(`${f.price} 1`), { target: { value: '71' } });
    fireEvent.click(screen.getByRole('button', { name: f.save }));
    expect(screen.getByRole('alert').textContent).toContain(err.price_over_mrp);
    expect(p.onSave).not.toHaveBeenCalled();
  });
  it('can add and remove sizes', () => {
    mk();
    fireEvent.click(screen.getByRole('button', { name: f.addSize }));
    expect(screen.getByLabelText(`${f.size} 2`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: f.removeSize.replace('{n}', '2') }));
    expect(screen.queryByLabelText(`${f.size} 2`)).toBeNull();
  });
  it('editing fills the form, keeps the ids, and shows who/when it last changed', () => {
    const p = mk({ data: existing, photos: 2 });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(f.editTitle);
    expect((screen.getByLabelText(f.nameEn) as HTMLInputElement).value).toBe('Rice');
    expect((screen.getByLabelText(`${f.price} 1`) as HTMLInputElement).value).toBe('65');
    expect(screen.getByText(f.lastChanged.replace('{date}', '2027-01-02'))).toBeTruthy();
    fireEvent.change(screen.getByLabelText(`${f.price} 1`), { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: f.save }));
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1', in_delivery: true, variants: [expect.objectContaining({ id: 'v1', price: 60, sku: 'R1' })] }));
  });
  it('"Show in the app" is off and explained with fewer than 2 photos, and works with 2', () => {
    mk({ data: { ...existing, product: { ...existing.product, in_delivery: false } }, photos: 1 });
    expect((screen.getByLabelText(f.inApp) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText(f.needPhotos)).toBeTruthy();
    cleanup();
    mk({ data: { ...existing, product: { ...existing.product, in_delivery: false } }, photos: 2 });
    expect((screen.getByLabelText(f.inApp) as HTMLInputElement).disabled).toBe(false);
  });
  it('shows a saved note when there is no error', () => {
    mk({ saved: true });
    expect(screen.getByText(f.saved)).toBeTruthy();
  });
  it('only one supplier can be main: choosing another main moves it', () => {
    const p = mk({ data: existing, photos: 2 });
    fireEvent.click(screen.getByRole('button', { name: f.addSupplier }));
    fireEvent.change(screen.getAllByLabelText(f.chooseSupplier)[1]!, { target: { value: '10' } });
    fireEvent.click(screen.getAllByLabelText(f.mainSupplier)[1]!);
    fireEvent.click(screen.getByRole('button', { name: f.save }));
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ suppliers: [{ id: 9, is_main: false }, { id: 10, is_main: true }] }));
  });
  it('shows a server refusal, is off while saving, and shows the photo area', () => {
    mk({ error: 'price_over_mrp', busy: true });
    expect(screen.getByRole('alert').textContent).toContain(err.price_over_mrp);
    expect((screen.getByRole('button', { name: f.save }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('PHOTOS')).toBeTruthy();
  });
});
