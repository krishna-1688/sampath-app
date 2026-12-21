// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { SuppliersPage, type SuppliersPageProps } from './suppliers';

afterEach(cleanup);
const s = t('en').admin.catalogue.sup;
const err = t('en').admin.catalogue.err as Record<string, string>;
const sup = (id: number, name: string, delayed = false) => ({ id, name, phone: '99', visit_day: 'Mon', lead_days: 2, delayed, notes: null, items: 4 });
const mk = (over: Partial<SuppliersPageProps> = {}) => {
  const p: SuppliersPageProps = { lang: 'en', suppliers: [sup(1, 'Sri Traders'), sup(2, 'Late Co', true)], error: null, note: null, busy: false, onSave: vi.fn(), onDelayed: vi.fn(), ...over };
  render(<SuppliersPage {...p} />);
  return p;
};

describe('SuppliersPage (M4.7)', () => {
  it('lists suppliers with item counts and a DELAYED badge', () => {
    mk();
    expect(screen.getAllByText(s.items.replace('{n}', '4'))).toHaveLength(2);
    expect(screen.getAllByText(s.delayed)).toHaveLength(1);
  });
  it('toggles delayed: mark one, and bring one back', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${s.markDelayed} Sri Traders` }));
    expect(p.onDelayed).toHaveBeenCalledWith(1, true);
    fireEvent.click(screen.getByRole('button', { name: `${s.markBack} Late Co` }));
    expect(p.onDelayed).toHaveBeenCalledWith(2, false);
  });
  it('adds a supplier; the name is needed', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: s.new }));
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(err.name_required);
    fireEvent.change(screen.getByLabelText(s.name), { target: { value: 'New Co' } });
    fireEvent.change(screen.getByLabelText(s.lead), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Co', lead_days: 3 }));
  });
  it('edits one: starts with its values and keeps the id', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${t('en').admin.catalogue.cats.edit} Sri Traders` }));
    expect((screen.getByLabelText(s.phone) as HTMLInputElement).value).toBe('99');
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ id: 1, name: 'Sri Traders', phone: '99', visit_day: 'Mon', lead_days: 2 }));
  });
  it('shows a note (items changed), a server error, and an empty state', () => {
    mk({ note: '5', error: 'not_allowed' });
    expect(screen.getByText(s.done.replace('{n}', '5'))).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(err.not_allowed);
    cleanup();
    mk({ suppliers: [] });
    expect(screen.getByText(s.empty)).toBeTruthy();
  });
});
