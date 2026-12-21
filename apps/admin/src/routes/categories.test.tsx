// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { CategoriesPage, type CategoriesPageProps } from './categories';

afterEach(cleanup);
const s = t('en').admin.catalogue.cats;
const err = t('en').admin.catalogue.err as Record<string, string>;
const cat = (id: number, name: string, parent: number | null = null, products = 0) => ({ id, parent_id: parent, name_ta: `${name}-ta`, name_en: name, sort: id, image: null, products });
const mk = (over: Partial<CategoriesPageProps> = {}) => {
  const p: CategoriesPageProps = { lang: 'en', categories: [cat(1, 'Grocery', null, 3), cat(2, 'Rice', 1, 2), cat(3, 'Dairy', null, 0)], error: null, busy: false, onSave: vi.fn(), onDelete: vi.fn(), onMove: vi.fn(), ...over };
  render(<CategoriesPage {...p} />);
  return p;
};

describe('CategoriesPage (M4.6)', () => {
  it('shows top categories with their sub-categories under them, and product counts', () => {
    mk();
    const items = screen.getAllByRole('listitem').map((l) => l.textContent);
    expect(items[0]).toContain('Grocery');
    expect(items[1]).toContain('Rice');
    expect(items[2]).toContain('Dairy');
    expect(screen.getByText(s.products.replace('{n}', '3'))).toBeTruthy();
  });
  it('adds a top-level category with both names', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: s.newTop }));
    fireEvent.change(screen.getByLabelText(s.nameTa), { target: { value: 'பால்' } });
    fireEvent.change(screen.getByLabelText(s.nameEn), { target: { value: 'Milk' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).toHaveBeenCalledWith({ name_ta: 'பால்', name_en: 'Milk', parent_id: null });
  });
  it('adds a sub-category under a chosen top category; the choice lists only top-level ones', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: s.newSub }));
    const opts = [...screen.getByLabelText(s.parent).querySelectorAll('option')].map((o) => o.textContent);
    expect(opts).toEqual(['Grocery', 'Dairy']);
    fireEvent.change(screen.getByLabelText(s.parent), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(s.nameTa), { target: { value: 'தயிர்' } });
    fireEvent.change(screen.getByLabelText(s.nameEn), { target: { value: 'Curd' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).toHaveBeenCalledWith({ name_ta: 'தயிர்', name_en: 'Curd', parent_id: 3 });
  });
  it('renames one: the form starts with its names and saves with its id', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${s.edit} Dairy` }));
    expect((screen.getByLabelText(s.nameEn) as HTMLInputElement).value).toBe('Dairy');
    fireEvent.change(screen.getByLabelText(s.nameEn), { target: { value: 'Milk & Dairy' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).toHaveBeenCalledWith({ id: 3, name_ta: 'Dairy-ta', name_en: 'Milk & Dairy', parent_id: null });
  });
  it('does not save without both names', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: s.newTop }));
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(err.names_required);
  });
  it('moves a category up or down among its neighbours; the first cannot go up', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${s.down} Grocery` }));
    expect(p.onMove).toHaveBeenCalledWith(1, 'down');
    expect(screen.queryByRole('button', { name: `${s.up} Grocery` })).toBeNull();
  });
  it('deletes only after the owner confirms, and shows the server refusal', () => {
    const p = mk({ error: 'category_in_use' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: `${s.delete} Dairy` }));
    expect(p.onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: `${s.delete} Dairy` }));
    expect(p.onDelete).toHaveBeenCalledWith(3);
    expect(screen.getByRole('alert').textContent).toBe(err.category_in_use);
    confirm.mockRestore();
  });
});
