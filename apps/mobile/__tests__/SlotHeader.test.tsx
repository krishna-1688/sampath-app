import { render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { SlotHeader, slotText } from '../src/features/home/SlotHeader';

const at = (iso: string) => new Date(iso);
const en = t('en');

describe('slotText', () => {
  it('12:59 IST: today 4 – 7 PM, order by 1 PM', () => {
    expect(slotText(at('2026-12-21T07:29:00Z'), 'en')).toBe('Today, 4 – 7 PM · order by 1 PM');
  });
  it('13:00 IST: tomorrow 10 AM – 1 PM', () => {
    expect(slotText(at('2026-12-21T07:30:00Z'), 'en')).toBe('Tomorrow, 10 AM – 1 PM');
  });
  it('UTC 18:31 is 00:01 IST the next day: still "today" for the new IST day', () => {
    expect(slotText(at('2026-12-21T18:31:00Z'), 'en')).toBe('Today, 4 – 7 PM · order by 1 PM');
  });
  it('speaks Tamil', () => {
    expect(slotText(at('2026-12-21T07:29:00Z'), 'ta')).toBe(`${t('ta').homePage.today}, 4 – 7 PM · ${t('ta').homePage.orderBy} 1 PM`);
  });
});

describe('SlotHeader', () => {
  it('signed out with no address shows "Set your location"', async () => {
    await render(<SlotHeader now={at('2026-12-21T07:29:00Z')} lang="en" address={null} />);
    expect(screen.getByText(en.homePage.setLocation)).toBeTruthy();
    expect(screen.getByText('Today, 4 – 7 PM · order by 1 PM')).toBeTruthy();
  });
  it('shows the address when there is one', async () => {
    await render(<SlotHeader now={at('2026-12-21T07:29:00Z')} lang="en" address="12 Main Road" />);
    expect(screen.getByText('12 Main Road')).toBeTruthy();
    expect(screen.queryByText(en.homePage.setLocation)).toBeNull();
  });
});
