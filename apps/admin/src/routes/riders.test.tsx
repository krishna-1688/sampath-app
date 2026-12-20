// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { RidersPage, type CashRow } from './riders';

afterEach(cleanup);
const s = t('en').admin.ridersPage;
const row = (over: Partial<CashRow> = {}): CashRow => ({ rider_id: 'r1', name: 'Murugan', delivered: 8, open: 0, upi: 4752, expected_cash: 2360, settled: null, ...over });
const setup = (rows: CashRow[], over = {}) => {
  const p = { lang: 'en' as const, day: '2027-01-05', rows, error: null, onDay: vi.fn(), onSettle: vi.fn(), ...over };
  render(<RidersPage {...p} />);
  return p;
};

describe('riders and cash (M12.5)', () => {
  it('lists the rider with delivered, UPI and the cash expected', () => {
    setup([row()]);
    expect(screen.getByText('Murugan')).toBeTruthy();
    expect(screen.getByText('₹4,752')).toBeTruthy();
    expect(screen.getAllByText('₹2,360').length).toBeGreaterThan(0);
  });
  it('settles with the expected amount when nothing differs, no note needed', () => {
    const p = setup([row()]);
    fireEvent.click(screen.getByRole('button', { name: `${s.settle} Murugan` }));
    expect(p.onSettle).toHaveBeenCalledWith('r1', 2360, null);
  });
  it('a difference needs a note, and the note is sent with it', () => {
    const p = setup([row()]);
    fireEvent.change(screen.getByLabelText(`${s.received} Murugan`), { target: { value: '2300' } });
    expect(screen.getByText(/₹60/)).toBeTruthy(); // the difference is shown as you type
    fireEvent.click(screen.getByRole('button', { name: `${s.settle} Murugan` }));
    expect(p.onSettle).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(s.noteRequired);
    fireEvent.change(screen.getByLabelText(`${s.note} Murugan`), { target: { value: 'Paid for petrol' } });
    fireEvent.click(screen.getByRole('button', { name: `${s.settle} Murugan` }));
    expect(p.onSettle).toHaveBeenCalledWith('r1', 2300, 'Paid for petrol');
  });
  it('a bad amount is refused', () => {
    const p = setup([row()]);
    fireEvent.change(screen.getByLabelText(`${s.received} Murugan`), { target: { value: '12.345' } });
    fireEvent.click(screen.getByRole('button', { name: `${s.settle} Murugan` }));
    expect(p.onSettle).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(s.badAmount);
  });
  it('a rider still on the road cannot be settled yet', () => {
    const p = setup([row({ open: 2 })]);
    const b = screen.getByRole('button', { name: `${s.settle} Murugan` }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    fireEvent.click(b);
    expect(p.onSettle).not.toHaveBeenCalled();
    expect(screen.getByText(s.openBlocks)).toBeTruthy();
  });
  it('a settled day shows what was received, the difference and the note, with no button', () => {
    setup([row({ settled: { received: 2300, expected: 2360, difference: -60, note: 'Paid for petrol' } })]);
    expect(screen.queryByRole('button', { name: `${s.settle} Murugan` })).toBeNull();
    expect(screen.getByText(s.settled)).toBeTruthy();
    expect(screen.getByText('Paid for petrol')).toBeTruthy();
    expect(screen.getByText(/−₹60|-₹60/)).toBeTruthy();
  });
  it('shows the empty message, a server error, and changes the day', () => {
    const p = setup([], { error: 'already_settled' });
    expect(screen.getByText(s.empty)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(s.already);
    fireEvent.change(screen.getByLabelText(s.day), { target: { value: '2027-01-06' } });
    expect(p.onDay).toHaveBeenCalledWith('2027-01-06');
  });
});
