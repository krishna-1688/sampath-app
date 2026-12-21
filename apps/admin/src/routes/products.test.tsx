// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import type { ListedProduct } from '@sampath/api';
import { ProductsPage, type ProductsPageProps } from './products';

afterEach(cleanup);
const s = t('en').admin.catalogue.products;
const prod = (id: string, name: string, over: Partial<ListedProduct> = {}): ListedProduct => ({ id, name_ta: name, name_en: name, brand: null, category_id: 1, in_delivery: true, daily_price: false, updated_at: '2027-01-01', updated_by: null, photos: 2,
  variants: [{ id: `${id}v`, size_label: '1 kg', price: 65, mrp: 70, stock: 20, low_at: 3, available: true }], ...over });
const mk = (over: Partial<ProductsPageProps> = {}) => {
  const p: ProductsPageProps = { lang: 'en', categories: [{ id: 1, parent_id: null, name_ta: 'மளிகை', name_en: 'Grocery', sort: 1, image: null, products: 3 }, { id: 2, parent_id: 1, name_ta: 'அரிசி', name_en: 'Rice', sort: 1, image: null, products: 2 }],
    suppliers: [{ id: 9, name: 'Sri Traders', phone: null, visit_day: null, lead_days: null, delayed: false, notes: null, items: 3 }], rows: [prod('a', 'Rice')], total: 1, filter: 'all', categoryId: null, supplierId: null, q: '', error: null,
    onFilter: vi.fn(), onCategory: vi.fn(), onSupplier: vi.fn(), onSearch: vi.fn(), onMore: vi.fn(), onRetry: vi.fn(), openHref: (id) => `/products/${id}`, newHref: '/products/new', ...over };
  render(<ProductsPage {...p} />);
  return p;
};

describe('ProductsPage (design A4)', () => {
  it('lists products with sizes and prices, the count, and a link to open each', () => {
    mk();
    expect(screen.getByText(s.count.replace('{n}', '1'))).toBeTruthy();
    const row = screen.getByRole('listitem');
    expect(within(row).getByText(/1 kg/)).toBeTruthy();
    expect(within(row).getByText(/₹65/)).toBeTruthy();
    expect(within(row).getByRole('link', { name: new RegExp(s.open) }).getAttribute('href')).toBe('/products/a');
    expect(screen.getByRole('link', { name: s.new }).getAttribute('href')).toBe('/products/new');
  });
  it('shows low stock and out of stock text per size, and the In app / Hidden badge', () => {
    mk({ rows: [prod('a', 'Oil', { in_delivery: false, variants: [{ id: '1', size_label: '1 L', price: 1, mrp: 1, stock: 2, low_at: 3, available: true }, { id: '2', size_label: '5 L', price: 1, mrp: 1, stock: 0, low_at: 3, available: false }] })] });
    expect(screen.getByText(s.left.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText(s.outOfStock)).toBeTruthy();
    expect(screen.getByText(s.notInApp)).toBeTruthy();
  });
  it('the filter tabs, category and supplier choices, and search call back', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: s.low }));
    expect(p.onFilter).toHaveBeenCalledWith('low');
    fireEvent.click(screen.getByRole('button', { name: s.hidden }));
    expect(p.onFilter).toHaveBeenCalledWith('hidden');
    fireEvent.change(screen.getByLabelText(s.allCategories), { target: { value: '2' } });
    expect(p.onCategory).toHaveBeenCalledWith(2);
    fireEvent.change(screen.getByLabelText(s.allCategories), { target: { value: '' } });
    expect(p.onCategory).toHaveBeenLastCalledWith(null);
    fireEvent.change(screen.getByLabelText(s.allSuppliers), { target: { value: '9' } });
    expect(p.onSupplier).toHaveBeenCalledWith(9);
    fireEvent.change(screen.getByLabelText(s.search), { target: { value: 'ric' } });
    expect(p.onSearch).toHaveBeenCalledWith('ric');
  });
  it('sub-categories are indented under their category in the choice', () => {
    mk();
    const opts = [...screen.getByLabelText(s.allCategories).querySelectorAll('option')].map((o) => o.textContent);
    expect(opts).toEqual([s.allCategories, 'Grocery (3)', '— Rice (2)']);
  });
  it('Show more appears only when there are more, and an empty list says so', () => {
    const p = mk({ rows: [prod('a', 'A')], total: 5 });
    fireEvent.click(screen.getByRole('button', { name: s.more }));
    expect(p.onMore).toHaveBeenCalled();
    cleanup();
    mk({ rows: [], total: 0 });
    expect(screen.getByText(s.empty)).toBeTruthy();
    expect(screen.queryByRole('button', { name: s.more })).toBeNull();
  });
  it('shows a load error with retry', () => {
    const p = mk({ error: 'load' });
    fireEvent.click(screen.getByRole('button', { name: t('en').admin.catalogue.err.retry }));
    expect(p.onRetry).toHaveBeenCalled();
  });
  it('shows Tamil names in Tamil', () => {
    mk({ lang: 'ta', rows: [prod('a', 'x', { name_ta: 'அரிசி', name_en: 'Rice' })] });
    expect(screen.getByText('அரிசி')).toBeTruthy();
  });
});

describe('ProductsPage links', () => {
  it('shows links to the other catalogue pages when given', () => {
    mk({ moreLinks: [{ href: '/categories', label: 'Categories' }, { href: '/import', label: 'Import' }] });
    expect(screen.getByRole('link', { name: 'Categories' }).getAttribute('href')).toBe('/categories');
    expect(screen.getByRole('link', { name: 'Import' }).getAttribute('href')).toBe('/import');
  });
});
