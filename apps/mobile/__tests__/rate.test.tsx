import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { RpcError } from '@sampath/api';
import { useRateOrder } from '../src/features/order/useRateOrder';
import { RateView, RATE_MAX_COMMENT } from '../src/features/order/RateView';

jest.setTimeout(30000);
const en = t('en').ratePage;

describe('useRateOrder', () => {
  it('starts at 4 stars like the design, toggles tags and sends once', async () => {
    const rateOrder = jest.fn().mockResolvedValue(null);
    const { result } = await renderHook(() => useRateOrder({ api: { rateOrder }, orderId: 9 }));
    expect(result.current.stars).toBe(4);
    await act(async () => { result.current.toggleTag('on_time'); result.current.toggleTag('fair_prices'); result.current.toggleTag('on_time'); result.current.setComment(' Good '); result.current.setStars(5); });
    await act(async () => { void result.current.send(); void result.current.send(); });
    expect(rateOrder).toHaveBeenCalledTimes(1);
    expect(rateOrder).toHaveBeenCalledWith(9, 5, ['fair_prices'], 'Good');
    expect(result.current.state).toBe('sent');
  });
  it('an empty comment is sent as null', async () => {
    const rateOrder = jest.fn().mockResolvedValue(null);
    const { result } = await renderHook(() => useRateOrder({ api: { rateOrder }, orderId: 9 }));
    await act(async () => { await result.current.send(); });
    expect(rateOrder.mock.calls[0]![3]).toBeNull();
  });
  it('refuses a comment over 500 characters without calling the server', async () => {
    const rateOrder = jest.fn();
    const { result } = await renderHook(() => useRateOrder({ api: { rateOrder }, orderId: 9 }));
    await act(async () => { result.current.setComment('a'.repeat(RATE_MAX_COMMENT + 1)); });
    await act(async () => { await result.current.send(); });
    expect(rateOrder).not.toHaveBeenCalled();
    expect(result.current.state).toBe('too_long');
  });
  it('a failure leaves the form so the customer can try again', async () => {
    const rateOrder = jest.fn().mockRejectedValueOnce(new RpcError('rate_order', 'x')).mockResolvedValueOnce(null);
    const { result } = await renderHook(() => useRateOrder({ api: { rateOrder }, orderId: 9 }));
    await act(async () => { await result.current.send(); });
    expect(result.current.state).toBe('error');
    await act(async () => { await result.current.send(); });
    expect(result.current.state).toBe('sent');
  });
});

const base = { lang: 'en' as const, orderLine: 'Order #1042', stars: 4, tags: ['on_time'], comment: '', state: 'idle' as const,
  onStars: jest.fn(), onTag: jest.fn(), onComment: jest.fn(), onSend: jest.fn(), onLater: jest.fn() };

describe('RateView (design 19)', () => {
  it('shows five star buttons, the word for the chosen stars, and the six tags', async () => {
    await render(<RateView {...base} />);
    expect(screen.getAllByRole('radio').length).toBe(5);
    expect(screen.getByText(en.stars[4])).toBeTruthy();
    for (const k of Object.values(en.tag)) expect(screen.getByText(k)).toBeTruthy();
  });
  it('tapping a star, a tag, Send and Later report', async () => {
    const o = { onStars: jest.fn(), onTag: jest.fn(), onSend: jest.fn(), onLater: jest.fn() };
    await render(<RateView {...base} {...o} />);
    await fireEvent.press(screen.getByRole('radio', { name: en.star.replace('{n}', '2') }));
    expect(o.onStars).toHaveBeenCalledWith(2);
    await fireEvent.press(screen.getByRole('checkbox', { name: en.tag.polite_rider }));
    expect(o.onTag).toHaveBeenCalledWith('polite_rider');
    await fireEvent.press(screen.getByRole('button', { name: en.send }));
    await fireEvent.press(screen.getByRole('button', { name: en.later }));
    expect(o.onSend).toHaveBeenCalled();
    expect(o.onLater).toHaveBeenCalled();
  });
  it('shows thanks when sent and an error when it failed', async () => {
    const { rerender } = await render(<RateView {...base} state="sent" />);
    expect(screen.getByText(en.thanks)).toBeTruthy();
    await rerender(<RateView {...base} state="error" />);
    expect(screen.getByText(en.error)).toBeTruthy();
    await rerender(<RateView {...base} state="too_long" />);
    expect(screen.getByText(en.tooLong)).toBeTruthy();
  });
});

// M14.7h (design 24): close button, delivered pill, ticked tags.
describe('RateView matches design 24', () => {
  it('a close button leaves like Later', async () => {
    const onLater = jest.fn();
    await render(<RateView {...base} onLater={onLater} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').sizeSheet.close }));
    expect(onLater).toHaveBeenCalled();
  });
  it('shows the delivered pill when given', async () => {
    await render(<RateView {...base} delivered="Delivered at 5:48 PM · Paid ₹752 by UPI" />);
    expect(screen.getByText('Delivered at 5:48 PM · Paid ₹752 by UPI')).toBeTruthy();
  });
  it('a chosen tag shows a tick', async () => {
    await render(<RateView {...base} />);
    expect(screen.getByTestId('tick-on_time')).toBeTruthy();
    expect(screen.queryByTestId('tick-well_packed')).toBeNull();
  });
});
