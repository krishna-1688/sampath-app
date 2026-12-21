// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { PricesPage, type PricesPageProps } from './prices';

afterEach(cleanup);
const s = t('en').admin.catalogue.prices;
const err = t('en').admin.catalogue.err as Record<string, string>;
const row = (v: string, name: string, price: number, mrp: number) => ({ variant_id: v, product_id: 'p', name_ta: name, name_en: name, size_label: '1 kg', price, mrp, updated_at: '2027-01-02T04:00:00Z' });
const mk = (over: Partial<PricesPageProps> = {}) => {
  const p: PricesPageProps = { lang: 'en', rows: [row('a', 'Tomato', 30, 40), row('b', 'Onion', 25, 30)], setAt: '2027-01-02 09:30', error: null, note: null, busy: false, onSave: vi.fn(), ...over };
  render(<PricesPage {...p} />);
  return p;
};
const input = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

describe('PricesPage (M4.9)', () => {
  it('lists daily-price items with the current price and MRP, and the time prices were last set', () => {
    mk();
    expect(input('Tomato 1 kg').value).toBe('30');
    expect(screen.getByText(s.mrp.replace('{n}', '40'))).toBeTruthy();
    expect(screen.getByText(s.setAt.replace('{time}', '2027-01-02 09:30'))).toBeTruthy();
  });
  it('shows "not set yet" before the first save', () => {
    mk({ setAt: null });
    expect(screen.getByText(s.never)).toBeTruthy();
  });
  it('sends only the changed rows, and counts them', () => {
    const p = mk();
    fireEvent.change(input('Tomato 1 kg'), { target: { value: '32' } });
    expect(screen.getByText(s.changed.replace('{n}', '1'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).toHaveBeenCalledWith([{ variant_id: 'a', price: 32 }]);
  });
  it('saving with nothing changed says so and sends nothing', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(s.nothing)).toBeTruthy();
  });
  it('refuses a price that is empty, zero or above the MRP, without sending', () => {
    const p = mk();
    fireEvent.change(input('Tomato 1 kg'), { target: { value: '41' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(screen.getByRole('alert').textContent).toContain(err.price_over_mrp);
    fireEvent.change(input('Tomato 1 kg'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(screen.getByRole('alert').textContent).toContain(err.bad_price);
    expect(p.onSave).not.toHaveBeenCalled();
  });
  it('shows the saved note when there is no error', () => {
    mk({ note: '2' });
    expect(screen.getByText(s.saved.replace('{n}', '2'))).toBeTruthy();
  });
  it('shows a server error (and then no saved note), and an empty hint', () => {
    mk({ note: '2', error: 'not_allowed' });
    expect(screen.queryByText(s.saved.replace('{n}', '2'))).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe(err.not_allowed);
    cleanup();
    mk({ rows: [] });
    expect(screen.getByText(s.empty)).toBeTruthy();
  });
});
