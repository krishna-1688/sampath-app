import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { SlotOption } from '@sampath/api';
import { SlotSheet, LOW_PLACES, slotLabelText } from '../src/features/checkout/SlotSheet';

const en = t('en').slotSheet;
const slot = (day: string, part: 'morning' | 'evening', left: number, over: Partial<SlotOption> = {}): SlotOption =>
  ({ day, part, left, full: left === 0, closed: false, earliest: false, ...over });
const slots: SlotOption[] = [
  slot('2027-01-04', 'evening', 6, { earliest: true }),
  slot('2027-01-05', 'morning', 2),
  slot('2027-01-05', 'evening', 0),
  slot('2027-01-06', 'morning', 9, { closed: true }),
];
const base = { visible: true, lang: 'en' as const, today: '2027-01-04', slots, selected: null as { day: string; part: 'morning' | 'evening' } | null, onSelect: jest.fn(), onClose: jest.fn() };

describe('SlotSheet', () => {
  it('labels today and tomorrow and shows the time range', () => {
    expect(slotLabelText(slots[0]!, '2027-01-04', 'en')).toBe(`${en.today}, ${en.evening}`);
    expect(slotLabelText(slots[1]!, '2027-01-04', 'en')).toBe(`${en.tomorrow}, ${en.morning}`);
  });
  it('marks the earliest slot', async () => {
    await render(<SlotSheet {...base} />);
    expect(screen.getByText(en.earliest, { exact: false })).toBeTruthy();
  });
  it('shows "N places left" and only says "Only N" when N is at most LOW_PLACES', async () => {
    expect(LOW_PLACES).toBe(3);
    await render(<SlotSheet {...base} />);
    expect(screen.getByText(new RegExp(en.left.replace('{n}', '6')))).toBeTruthy();
    expect(screen.getByText(en.onlyLeft.replace('{n}', '2'))).toBeTruthy();
  });
  it('a full slot says FULL and cannot be chosen', async () => {
    const onSelect = jest.fn();
    await render(<SlotSheet {...base} onSelect={onSelect} />);
    expect(screen.getByText(en.full)).toBeTruthy();
    const full = screen.getAllByRole('radio').find((r) => /FULL/.test(String(r.props.accessibilityLabel)))!;
    expect(full.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(full);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it('a closed slot says Closed and cannot be chosen', async () => {
    const onSelect = jest.fn();
    await render(<SlotSheet {...base} onSelect={onSelect} />);
    expect(screen.getByText(en.closed)).toBeTruthy();
    const closed = screen.getAllByRole('radio').find((r) => String(r.props.accessibilityLabel).includes(en.closed))!;
    await fireEvent.press(closed);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it('choosing an open slot reports it', async () => {
    const onSelect = jest.fn();
    await render(<SlotSheet {...base} onSelect={onSelect} />);
    await fireEvent.press(screen.getAllByRole('radio')[1]!);
    expect(onSelect).toHaveBeenCalledWith({ day: '2027-01-05', part: 'morning' });
  });
});

// M14.7g (design 15): grouped by day, FASTEST / FULL tags, a confirm button, a close button.
describe('SlotSheet matches design 15', () => {
  it('groups slots under day headers with the weekday and date', async () => {
    await render(<SlotSheet {...base} />);
    expect(screen.getByText('TODAY · MON 4 JAN')).toBeTruthy();
    expect(screen.getByText('TOMORROW · TUE 5 JAN')).toBeTruthy();
    expect(screen.getByText('WED 6 JAN')).toBeTruthy();
  });
  it('says until when to order for the same evening', async () => {
    await render(<SlotSheet {...base} cutoff="1 PM" />);
    expect(screen.getByText(en.sameEvening.replace('{time}', '1 PM'))).toBeTruthy();
  });
  it('tags the earliest slot FASTEST', async () => {
    await render(<SlotSheet {...base} />);
    expect(screen.getByText(en.fastest)).toBeTruthy();
  });
  it('the button names the chosen slot and confirms it', async () => {
    const onConfirm = jest.fn();
    await render(<SlotSheet {...base} selected={{ day: '2027-01-05', part: 'morning' }} onConfirm={onConfirm} />);
    await fireEvent.press(screen.getByRole('button', { name: en.deliver.replace('{slot}', `${en.tomorrow}, ${en.morning}`) }));
    expect(onConfirm).toHaveBeenCalled();
  });
  it('with nothing chosen the button names the earliest slot', async () => {
    await render(<SlotSheet {...base} />);
    expect(screen.getByRole('button', { name: en.deliver.replace('{slot}', `${en.today}, ${en.evening}`) })).toBeTruthy();
  });
  it('has a close button', async () => {
    const onClose = jest.fn();
    await render(<SlotSheet {...base} onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').sizeSheet.close }));
    expect(onClose).toHaveBeenCalled();
  });
  it('with no open times it says so instead of an empty sheet', async () => {
    await render(<SlotSheet {...base} slots={[]} />);
    expect(screen.getByText(en.noneOpen)).toBeTruthy();
  });
});
