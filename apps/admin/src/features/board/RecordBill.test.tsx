// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { RecordBill } from './RecordBill';

afterEach(cleanup);
const s = t('en').admin.boardPage.recordBill;
const setup = (over = {}) => {
  const p = { lang: 'en' as const, orderId: 1042, customer: 'Lakshmi', estimate: 752, error: null, other: undefined, busy: false, onSubmit: vi.fn(), onClose: vi.fn(), ...over };
  render(<RecordBill {...p} />);
  return p;
};
const fill = (no: string, amt: string) => {
  fireEvent.change(screen.getByLabelText(s.billNo), { target: { value: no } });
  fireEvent.change(screen.getByLabelText(s.amount), { target: { value: amt } });
};

describe('RecordBill (design A2 "Enter the bill here")', () => {
  it('shows the order, customer and the estimate', () => {
    setup();
    expect(screen.getByText(/#1042/)).toBeTruthy();
    expect(screen.getByText(/Lakshmi/)).toBeTruthy();
    expect(screen.getByText(s.estimate.replace('{amount}', '₹752'))).toBeTruthy();
  });
  it('sends the trimmed bill number, the amount and the note', () => {
    const p = setup();
    fill('  SD-0418 ', '752.00');
    fireEvent.change(screen.getByLabelText(s.note), { target: { value: 'one swap' } });
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSubmit).toHaveBeenCalledWith('SD-0418', 752, 'one swap');
  });
  it('an empty note goes as null', () => {
    const p = setup();
    fill('A1', '10');
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(p.onSubmit).toHaveBeenCalledWith('A1', 10, null);
  });
  it('needs a bill number, and an amount above 0 with at most 2 decimals', () => {
    const p = setup();
    fill('', '10');
    fireEvent.click(screen.getByRole('button', { name: s.save }));
    expect(screen.getByRole('alert').textContent).toBe(s.err.bill_no_required);
    for (const bad of ['0', '-5', '', 'abc', '10.123']) {
      fill('A1', bad);
      fireEvent.click(screen.getByRole('button', { name: s.save }));
      expect(screen.getByRole('alert').textContent).toBe(s.err.bad_amount);
    }
    expect(p.onSubmit).not.toHaveBeenCalled();
  });
  it('shows the server answer, naming the other order for a taken number', () => {
    setup({ error: 'bill_no_taken', other: 1031 });
    expect(screen.getByRole('alert').textContent).toBe(s.err.bill_no_taken.replace('{n}', '1031'));
  });
  it('is disabled while saving and can be closed', () => {
    const p = setup({ busy: true });
    expect((screen.getByRole('button', { name: s.save }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: s.cancel }));
    expect(p.onClose).toHaveBeenCalled();
  });
});
