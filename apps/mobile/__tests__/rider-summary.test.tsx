import { fireEvent, render, screen } from '@testing-library/react-native';
import { summarizeRun, t, type RunStop } from '@sampath/shared';
import { SummaryView } from '../src/features/rider/SummaryView';

const en = t('en').riderSummary;
const s = (id: number, status: RunStop['status'], extra: Partial<RunStop> = {}): RunStop => ({ order_id: id, status, village: 'Melur', landmark: null, km: 1, total: 100, pay_mode: 'cash', paid_upi: 0, paid_cash: 0, name: `C${id}`, phone: null, ...extra });
const stops = [s(1, 'delivered', { paid_upi: 4752 }), s(2, 'delivered', { paid_cash: 770 }), s(3, 'delivered', { paid_cash: 1590 }), s(4, 'returned', { name: 'Prakash', village: 'Pudhur', total: 318 })];
const base = { lang: 'en' as const, dateLabel: 'Thu 17 Dec', summary: summarizeRun(stops), handedOver: false, onHandOver: jest.fn(), onBack: jest.fn(), onDone: jest.fn() };

describe('SummaryView (design R4)', () => {
  it('shows delivered and returned counts, the money split, and the cash list', async () => {
    await render(<SummaryView {...base} />);
    expect(screen.getByText(en.upiPaid.replace('{n}', '1'))).toBeTruthy();
    expect(screen.getByText(en.cashPaid.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText('₹4,752')).toBeTruthy();
    expect(screen.getByText('₹7,112')).toBeTruthy();
    expect(screen.getByText('C2, Melur')).toBeTruthy();
    expect(screen.getByText('₹1,590')).toBeTruthy();
    expect(screen.getByText('Prakash, Pudhur · ₹318')).toBeTruthy();
  });
  it('the hand-over button names the cash amount', async () => {
    const onHandOver = jest.fn();
    await render(<SummaryView {...base} onHandOver={onHandOver} />);
    await fireEvent.press(screen.getByRole('button', { name: en.handOver.replace('{amount}', '₹2,360') }));
    expect(onHandOver).toHaveBeenCalled();
  });
  it('with no cash it says so and the button just finishes the run', async () => {
    await render(<SummaryView {...base} summary={summarizeRun([s(1, 'delivered', { paid_upi: 100 })])} />);
    expect(screen.getByText(en.noCash)).toBeTruthy();
    expect(screen.getByRole('button', { name: en.handOverNone })).toBeTruthy();
  });
  it('open stops block the hand-over', async () => {
    const onHandOver = jest.fn();
    await render(<SummaryView {...base} onHandOver={onHandOver} summary={summarizeRun([s(1, 'out'), s(2, 'delivered', { paid_cash: 50 })])} />);
    expect(screen.getByText(en.open.replace('{n}', '1'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.handOver.replace('{amount}', '₹50') }));
    expect(onHandOver).not.toHaveBeenCalled();
  });
  it('after the hand-over it thanks the rider', async () => {
    await render(<SummaryView {...base} handedOver />);
    expect(screen.getByText(en.doneText)).toBeTruthy();
  });
});
