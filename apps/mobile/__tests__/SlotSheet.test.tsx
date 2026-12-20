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
