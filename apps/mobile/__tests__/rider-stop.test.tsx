import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t, type RiderStop, type StopItem } from '@sampath/shared';
import { useRiderStop } from '../src/features/rider/useRiderStop';
import { Text } from 'react-native';
import { StopView } from '../src/features/rider/StopView';

jest.setTimeout(30000);
const en = t('en').riderStop;
const order = (extra: Partial<RiderStop> = {}): RiderStop => ({ id: 7, status: 'out', total: 752, pay_mode: 'upi', paid_upi: 0, paid_cash: 0, name: 'Lakshmi', phone: '+919876500000', alt_phone: null, village: 'Melur', landmark: 'Near the Amman temple', lat: 11.2, lng: 78.9, km: 0.6, tries: 0, ...extra });
const items: StopItem[] = [{ name_ta: 'எண்ணெய்', name_en: 'Gingelly oil', size: '1 L', qty: 1, swapped: false }, { name_ta: 'துவரம் பருப்பு', name_en: 'Toor dal', size: '1 kg', qty: 2, swapped: true }];

describe('useRiderStop', () => {
  it('loads the stop', async () => {
    const api = { stop: jest.fn().mockResolvedValue({ order: order(), items }), failDelivery: jest.fn() };
    const { result } = await renderHook(() => useRiderStop({ api, orderId: 7 }));
    await act(async () => {});
    expect(api.stop).toHaveBeenCalledWith(7);
    expect(result.current.stop?.order.name).toBe('Lakshmi');
  });
  it('cannot send without a reason; with one it reports the result once', async () => {
    const api = { stop: jest.fn().mockResolvedValue({ order: order(), items }), failDelivery: jest.fn().mockResolvedValue({ status: 'returned', codBlocked: false }) };
    const { result } = await renderHook(() => useRiderStop({ api, orderId: 7 }));
    await act(async () => {});
    await act(async () => { await result.current.confirmFail(); });
    expect(api.failDelivery).not.toHaveBeenCalled();
    await act(async () => { result.current.pickReason('refused'); });
    await act(async () => { void result.current.confirmFail(); void result.current.confirmFail(); });
    expect(api.failDelivery).toHaveBeenCalledTimes(1);
    expect(api.failDelivery).toHaveBeenCalledWith(7, 'refused');
    expect(result.current.outcome).toEqual({ status: 'returned', codBlocked: false });
  });
  it('a failed send keeps the reason so the rider can try again', async () => {
    const api = { stop: jest.fn().mockResolvedValue({ order: order(), items }), failDelivery: jest.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValueOnce({ status: 'cancelled', codBlocked: true }) };
    const { result } = await renderHook(() => useRiderStop({ api, orderId: 7 }));
    await act(async () => {});
    await act(async () => { result.current.pickReason('not_home'); });
    await act(async () => { await result.current.confirmFail(); });
    expect(result.current.sendError).toBe(true);
    expect(result.current.reason).toBe('not_home');
    await act(async () => { await result.current.confirmFail(); });
    expect(result.current.outcome).toEqual({ status: 'cancelled', codBlocked: true });
    expect(result.current.sendError).toBe(false);
  });
  it('a load error is reported', async () => {
    const api = { stop: jest.fn().mockRejectedValue(new Error('x')), failDelivery: jest.fn() };
    const { result } = await renderHook(() => useRiderStop({ api, orderId: 7 }));
    await act(async () => {});
    expect(result.current.loadError).toBe(true);
  });
});

const base = { lang: 'en' as const, stop: { order: order(), items }, reason: null, sending: false, sendError: false, outcome: null, loadError: false,
  onBack: jest.fn(), onNavigate: jest.fn(), onOpenUrl: jest.fn(), onReason: jest.fn(), onConfirmFail: jest.fn(), onHandedOver: jest.fn(), onDone: jest.fn() };

describe('StopView (design R2)', () => {
  it('shows name, place, amount, pay type, landmark and the items with the swap note', async () => {
    await render(<StopView {...base} />);
    expect(screen.getByText('Lakshmi')).toBeTruthy();
    expect(screen.getByText('Melur')).toBeTruthy();
    expect(screen.getByText('₹752')).toBeTruthy();
    expect(screen.getByText(en.collectUpi)).toBeTruthy();
    expect(screen.getByText(/Near the Amman temple/)).toBeTruthy();
    expect(screen.getByText(/Gingelly oil/)).toBeTruthy();
    expect(screen.getByText(/Toor dal/)).toBeTruthy();
    expect(screen.getAllByText(en.swapped).length).toBe(1);
  });
  it('Navigate, Call and Message open links; with no pin Navigate is disabled', async () => {
    const onOpenUrl = jest.fn(), onNavigate = jest.fn();
    const { rerender } = await render(<StopView {...base} onOpenUrl={onOpenUrl} onNavigate={onNavigate} />);
    await fireEvent.press(screen.getByRole('button', { name: en.navigate }));
    expect(onNavigate).toHaveBeenCalledWith({ lat: 11.2, lng: 78.9 });
    await fireEvent.press(screen.getByRole('button', { name: en.call }));
    expect(onOpenUrl).toHaveBeenLastCalledWith('tel:+919876500000');
    await fireEvent.press(screen.getByRole('button', { name: en.message }));
    expect(onOpenUrl.mock.calls.at(-1)![0]).toMatch(/^sms:\+919876500000\?body=/);
    onNavigate.mockClear();
    await rerender(<StopView {...base} onOpenUrl={onOpenUrl} onNavigate={onNavigate} stop={{ order: order({ lat: null, lng: null }), items }} />);
    await fireEvent.press(screen.getByRole('button', { name: en.navigate }));
    expect(onNavigate).not.toHaveBeenCalled();
  });
  it('shows the map it is given, and none when the address has no pin', async () => {
    const { rerender } = await render(<StopView {...base} map={<Text>MAP</Text>} />);
    expect(screen.getByText('MAP')).toBeTruthy();
    await rerender(<StopView {...base} map={<Text>MAP</Text>} stop={{ order: order({ lat: null, lng: null }), items }} />);
    expect(screen.queryByText('MAP')).toBeNull();
    expect(screen.getByText(en.noPin)).toBeTruthy();
  });
  it('a customer without a name is shown by phone number', async () => {
    await render(<StopView {...base} stop={{ order: order({ name: null }), items }} />);
    expect(screen.getByText('+919876500000')).toBeTruthy();
  });
  it('a reason must be picked before the confirm button appears', async () => {
    const onReason = jest.fn();
    const { rerender } = await render(<StopView {...base} onReason={onReason} />);
    expect(screen.queryByRole('button', { name: en.confirmFail.replace('{reason}', en.reason.refused) })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: en.reason.refused }));
    expect(onReason).toHaveBeenCalledWith('refused');
    const onConfirmFail = jest.fn();
    await rerender(<StopView {...base} reason="refused" onConfirmFail={onConfirmFail} />);
    await fireEvent.press(screen.getByRole('button', { name: en.confirmFail.replace('{reason}', en.reason.refused) }));
    expect(onConfirmFail).toHaveBeenCalled();
  });
  it('Handed over carries the amount to the payment screen', async () => {
    const onHandedOver = jest.fn();
    await render(<StopView {...base} onHandedOver={onHandedOver} />);
    await fireEvent.press(screen.getByRole('button', { name: en.handedOver.replace('{amount}', '₹752') }));
    expect(onHandedOver).toHaveBeenCalled();
  });
  it('the second try shows a warning', async () => {
    await render(<StopView {...base} stop={{ order: order({ tries: 1 }), items }} />);
    expect(screen.getByText(en.secondTry)).toBeTruthy();
  });
  it('after a failed delivery it says what happens next and goes back to the run', async () => {
    const onDone = jest.fn();
    const { rerender } = await render(<StopView {...base} onDone={onDone} outcome={{ status: 'returned', codBlocked: false }} />);
    expect(screen.getByText(en.returnedDone)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.backToRun }));
    expect(onDone).toHaveBeenCalled();
    await rerender(<StopView {...base} outcome={{ status: 'cancelled', codBlocked: true }} />);
    expect(screen.getByText(en.cancelledDone)).toBeTruthy();
  });
  it('shows a send error and a load error', async () => {
    const { rerender } = await render(<StopView {...base} reason="refused" sendError />);
    expect(screen.getByText(en.error)).toBeTruthy();
    await rerender(<StopView {...base} stop={null} loadError />);
    expect(screen.getByText(en.loadError)).toBeTruthy();
  });
});

describe('StopView, saved offline', () => {
  it('says the report is saved on the phone', async () => {
    await render(<StopView {...base} outcome={{ status: 'queued', codBlocked: false }} />);
    expect(screen.getByText(en.queuedDone)).toBeTruthy();
  });
});

// M14.7k (design R2): dark header with the order number and the distance pill.
describe('StopView matches design R2', () => {
  it('header names the order and shows the km pill', async () => {
    await render(<StopView {...base} />);
    expect(screen.getByText(en.orderNo.replace('{n}', '7'))).toBeTruthy();
    expect(screen.getByText('0.6 km')).toBeTruthy();
  });
  it('no km pill when the distance is unknown', async () => {
    await render(<StopView {...base} stop={{ order: order({ km: null }), items }} />);
    expect(screen.queryByText(/ km$/)).toBeNull();
  });
});
