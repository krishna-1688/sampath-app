// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { SlotsPage, type SlotRow } from './slots';

afterEach(cleanup);
const s = t('en').admin.slotsPage;
const rows: SlotRow[] = [
  { day: '2027-01-04', part: 'morning', capacity: 25, booked: 10, closed: false },
  { day: '2027-01-04', part: 'evening', capacity: 30, booked: 0, closed: true },
];
const setup = (over = {}) => {
  const p = { lang: 'en' as const, slots: rows, onSetCapacity: vi.fn(), onSetClosed: vi.fn(), ...over };
  render(<SlotsPage {...p} />);
  return p;
};

describe('slots page', () => {
  it('lists each slot with places and booked', () => {
    setup();
    expect(screen.getAllByRole('row').length).toBe(3); // header + 2
    expect(screen.getByLabelText(`${s.capacity} 2027-01-04 ${s.morning}`)).toBeTruthy();
  });
  it('saves a new capacity', () => {
    const p = setup();
    fireEvent.change(screen.getByLabelText(`${s.capacity} 2027-01-04 ${s.morning}`), { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: `${s.save} 2027-01-04 ${s.morning}` }));
    expect(p.onSetCapacity).toHaveBeenCalledWith('2027-01-04', 'morning', 40);
  });
  it('refuses a capacity below booked, with a message and no call', () => {
    const p = setup();
    fireEvent.change(screen.getByLabelText(`${s.capacity} 2027-01-04 ${s.morning}`), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: `${s.save} 2027-01-04 ${s.morning}` }));
    expect(screen.getByText(s.belowBooked)).toBeTruthy();
    expect(p.onSetCapacity).not.toHaveBeenCalled();
  });
  it('closes and reopens a slot', () => {
    const p = setup();
    fireEvent.click(screen.getByRole('button', { name: `${s.close} 2027-01-04 ${s.morning}` }));
    expect(p.onSetClosed).toHaveBeenCalledWith('2027-01-04', 'morning', true);
    fireEvent.click(screen.getByRole('button', { name: `${s.reopen} 2027-01-04 ${s.evening}` }));
    expect(p.onSetClosed).toHaveBeenCalledWith('2027-01-04', 'evening', false);
  });
});
