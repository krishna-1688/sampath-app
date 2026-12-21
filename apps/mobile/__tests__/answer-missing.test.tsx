import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { OrderStatusView } from '../src/features/order/OrderStatusView';
import { useAnswerMissing } from '../src/features/order/useAnswerMissing';

jest.setTimeout(30000);
const en = t('en').orderPage;
const mk = (items: OrderDetail['items']): OrderDetail => ({
  order: { id: 42, kind: 'items', status: 'picking', slot_day: '2027-01-04', slot_part: 'evening', total: 276, bill_no: null, missing_rule: 'call', created_at: '2027-01-04T05:00:00Z', rider_name: null, rider_phone: null, shop_phone: '+910000000000', est_total: 276, final_total: null, fee: 0, paid_upi: 0, paid_cash: 0, pay_mode: 'cash', list_note: null, billed_at: null, packed_by: null, customer_name: null, village: null, rating: null } as OrderDetail['order'],
  items, events: [],
});
const item = (name: string, over: Partial<OrderDetail['items'][number]> = {}): OrderDetail['items'][number] =>
  ({ variant_id: name, name_ta: name, name_en: name, size: '1 kg', qty: 2, picked_qty: null, line_status: 'ok', price: 10, swap_name_ta: null, swap_name_en: null, ...over });
const base = { lang: 'en' as const, error: false, onRetry: jest.fn(), onCall: jest.fn(), onEdit: jest.fn(), today: '2027-01-04' };

describe('OrderStatusView answer buttons (design 17)', () => {
  it('a waiting line shows Take a similar one and Remove it, and sends the choice', async () => {
    const onAnswer = jest.fn();
    await render(<OrderStatusView {...base} detail={mk([item('Toor dal', { line_status: 'waiting_customer', picked_qty: 0 })])} onAnswer={onAnswer} answering={[]} />);
    expect(screen.getByText(en.waiting)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.takeSimilar }));
    expect(onAnswer).toHaveBeenCalledWith('Toor dal', 'similar');
    await fireEvent.press(screen.getByRole('button', { name: en.removeIt }));
    expect(onAnswer).toHaveBeenCalledWith('Toor dal', 'remove');
  });
  it('the buttons are disabled while that line is being answered', async () => {
    const onAnswer = jest.fn();
    await render(<OrderStatusView {...base} detail={mk([item('Toor dal', { line_status: 'waiting_customer' })])} onAnswer={onAnswer} answering={['Toor dal']} />);
    await fireEvent.press(screen.getByRole('button', { name: en.removeIt }));
    expect(onAnswer).not.toHaveBeenCalled();
  });
  it('a line the customer asked to swap says the shop is choosing one, with no buttons', async () => {
    await render(<OrderStatusView {...base} detail={mk([item('Toor dal', { line_status: 'swap_wanted' })])} onAnswer={jest.fn()} answering={[]} />);
    expect(screen.getByText(en.swapWanted)).toBeTruthy();
    expect(screen.queryByRole('button', { name: en.removeIt })).toBeNull();
  });
  it('other lines and a view without the handler show no buttons', async () => {
    await render(<OrderStatusView {...base} detail={mk([item('A'), item('B', { line_status: 'waiting_customer' })])} />);
    expect(screen.queryByRole('button', { name: en.removeIt })).toBeNull();
  });
  it('a note says when the shop already decided', async () => {
    await render(<OrderStatusView {...base} detail={mk([item('A')])} answerNote={en.alreadyDecided} />);
    expect(screen.getByText(en.alreadyDecided)).toBeTruthy();
  });
});

describe('useAnswerMissing', () => {
  it('sends the answer once per line, reloads, and clears busy', async () => {
    let release!: () => void;
    const answerMissing = jest.fn().mockImplementationOnce(() => new Promise((r) => { release = () => r({ status: 'removed' }); }));
    const reload = jest.fn();
    const { result } = await renderHook(() => useAnswerMissing({ api: { answerMissing }, orderId: 42, reload, labels: { alreadyDecided: 'late', error: 'err' } }));
    await act(async () => { void result.current.answer('v', 'remove'); void result.current.answer('v', 'remove'); });
    expect(answerMissing).toHaveBeenCalledTimes(1);
    expect(result.current.answering).toEqual(['v']);
    await act(async () => release());
    await waitFor(() => expect(result.current.answering).toEqual([]));
    expect(answerMissing).toHaveBeenCalledWith(42, 'v', 'remove');
    expect(reload).toHaveBeenCalled();
    expect(result.current.note).toBeNull();
  });
  it('already_resolved shows the late note and still reloads', async () => {
    const reload = jest.fn();
    const { result } = await renderHook(() => useAnswerMissing({ api: { answerMissing: jest.fn().mockResolvedValue({ status: 'already_resolved' }) }, orderId: 1, reload, labels: { alreadyDecided: 'late', error: 'err' } }));
    await act(async () => { await result.current.answer('v', 'similar'); });
    expect(result.current.note).toBe('late');
    expect(reload).toHaveBeenCalled();
  });
  it('a failure shows the error note', async () => {
    const { result } = await renderHook(() => useAnswerMissing({ api: { answerMissing: jest.fn().mockRejectedValue(new Error('x')) }, orderId: 1, reload: jest.fn(), labels: { alreadyDecided: 'late', error: 'err' } }));
    await act(async () => { await result.current.answer('v', 'remove'); });
    expect(result.current.note).toBe('err');
  });
});
