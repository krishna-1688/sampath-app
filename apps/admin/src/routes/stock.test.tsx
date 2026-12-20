// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import type { StockRow } from '@sampath/api';
import { StockPage, type StockPageProps } from './stock';

afterEach(cleanup);
const s = t('en').admin.stockPage;
const row = (id: string, extra: Partial<StockRow> = {}): StockRow => ({ variant_id: id, name_en: `Item ${id}`, name_ta: `பொருள் ${id}`, size: '1 kg', shelf: 'A2', stock: 2, low_at: 3, available: false, auto_off: true, supplier_off: false, low: true, missing_7d: 0, flagged: false, ...extra });
const setup = (over: Partial<StockPageProps> = {}) => {
  const p: StockPageProps = { lang: 'en', rows: [row('a')], error: null, busy: [], note: null, onIn: vi.fn(), onCount: vi.fn(), onRetry: vi.fn(), ...over };
  render(<StockPage {...p} />);
  return p;
};
const rowEl = (name: string) => screen.getByText(new RegExp(name)).closest('li') as HTMLElement;

describe('StockPage (M10.5)', () => {
  it('shows each low item with its stock and that it is hidden in the app', () => {
    setup();
    const li = rowEl('Item a');
    expect(within(li).getByText(s.stock.replace('{n}', '2'))).toBeTruthy();
    expect(within(li).getByText(s.hidden)).toBeTruthy();
  });
  it('flagged items say to count them and how often they were missed; items with no figure say so', () => {
    setup({ rows: [row('f', { flagged: true, missing_7d: 4, stock: null, low: false, available: true, auto_off: false })] });
    const li = rowEl('Item f');
    expect(within(li).getByText(s.flagged)).toBeTruthy();
    expect(within(li).getByText(s.missed.replace('{n}', '4'))).toBeTruthy();
    expect(within(li).getByText(s.noFigure)).toBeTruthy();
  });
  it('adds stock with the typed quantity', () => {
    const p = setup();
    const li = rowEl('Item a');
    fireEvent.change(within(li).getByLabelText(s.qty), { target: { value: '12.5' } });
    fireEvent.click(within(li).getByRole('button', { name: s.add }));
    expect(p.onIn).toHaveBeenCalledWith('a', 12.5);
  });
  it('sets a count, and 0 is a valid count', () => {
    const p = setup();
    const li = rowEl('Item a');
    fireEvent.change(within(li).getByLabelText(s.qty), { target: { value: '0' } });
    fireEvent.click(within(li).getByRole('button', { name: s.count }));
    expect(p.onCount).toHaveBeenCalledWith('a', 0);
  });
  it('refuses empty, negative and non-numeric quantities, and 0 for adding stock', () => {
    const p = setup();
    const li = rowEl('Item a');
    for (const bad of ['', '-1', 'abc']) {
      fireEvent.change(within(li).getByLabelText(s.qty), { target: { value: bad } });
      fireEvent.click(within(li).getByRole('button', { name: s.add }));
      fireEvent.click(within(li).getByRole('button', { name: s.count }));
    }
    fireEvent.change(within(li).getByLabelText(s.qty), { target: { value: '0' } });
    fireEvent.click(within(li).getByRole('button', { name: s.add }));
    expect(p.onIn).not.toHaveBeenCalled();
    expect(p.onCount).not.toHaveBeenCalled();
    expect(within(li).getByRole('alert').textContent).toBe(s.bad);
  });
  it('disables a row while its call is in flight', () => {
    setup({ busy: ['a'] });
    expect((within(rowEl('Item a')).getByRole('button', { name: s.add }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('says when nothing is low, and shows load and save errors', () => {
    setup({ rows: [] });
    expect(screen.getByText(s.empty)).toBeTruthy();
    cleanup();
    const p = setup({ error: 'load' });
    fireEvent.click(screen.getByRole('button', { name: s.retry }));
    expect(p.onRetry).toHaveBeenCalled();
    cleanup();
    setup({ error: 'unknown' });
    expect(screen.getByRole('alert').textContent).toContain(s.error);
  });
  it('shows the saved note, and Tamil names in Tamil', () => {
    setup({ note: s.saved, lang: 'ta', rows: [row('a')] });
    expect(screen.getByText(s.saved)).toBeTruthy();
    expect(screen.getByText(/பொருள் a/)).toBeTruthy();
  });
});
