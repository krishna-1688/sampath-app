import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { usePinZone } from '../src/features/address/usePinZone';
import { PinView } from '../src/features/address/PinView';

jest.useFakeTimers();
const okZone = { status: 'ok' as const, zone: 'A', km: 1.2, fee: 10, min_order: 300, free_above: 500 };

describe('usePinZone', () => {
  it('waits 500 ms of stillness before asking, and only asks about the last position', async () => {
    const zoneForPin = jest.fn().mockResolvedValue(okZone);
    const { rerender } = await renderHook((p: { lat: number; lng: number }) => usePinZone({ api: { zoneForPin } as never, ...p }), { initialProps: { lat: 11, lng: 78 } });
    await act(async () => { await jest.advanceTimersByTimeAsync(300); });
    await rerender({ lat: 11.001, lng: 78 });
    await act(async () => { await jest.advanceTimersByTimeAsync(300); });
    expect(zoneForPin).not.toHaveBeenCalled();
    await act(async () => { await jest.advanceTimersByTimeAsync(250); });
    expect(zoneForPin).toHaveBeenCalledTimes(1);
    expect(zoneForPin).toHaveBeenCalledWith(11.001, 78);
  });
  it('is "loading" until the server answers, then ok with the fee', async () => {
    let done: (v: unknown) => void = () => {};
    const zoneForPin = jest.fn(() => new Promise((r) => (done = r)));
    const { result } = await renderHook(() => usePinZone({ api: { zoneForPin } as never, lat: 11, lng: 78 }));
    expect(result.current.state).toBe('loading');
    await act(async () => { await jest.advanceTimersByTimeAsync(500); });
    expect(result.current.state).toBe('loading');
    await act(async () => done(okZone));
    expect(result.current.state).toBe('ok');
    expect(result.current.zone).toMatchObject({ zone: 'A', fee: 10 });
  });
  it('reports outside and error states', async () => {
    const out = await renderHook(() => usePinZone({ api: { zoneForPin: jest.fn().mockResolvedValue({ status: 'not_serviceable', km: 20 }) } as never, lat: 1, lng: 1 }));
    await act(async () => { await jest.advanceTimersByTimeAsync(500); });
    expect(out.result.current.state).toBe('outside');
    const bad = await renderHook(() => usePinZone({ api: { zoneForPin: jest.fn().mockRejectedValue(new Error('net')) } as never, lat: 1, lng: 1 }));
    await act(async () => { await jest.advanceTimersByTimeAsync(500); });
    expect(bad.result.current.state).toBe('error');
  });
  it('ignores a slow answer for an older pin', async () => {
    const resolvers: ((v: unknown) => void)[] = [];
    const zoneForPin = jest.fn(() => new Promise((r) => resolvers.push(r)));
    const { result, rerender } = await renderHook((p: { lat: number }) => usePinZone({ api: { zoneForPin } as never, lat: p.lat, lng: 78 }), { initialProps: { lat: 11 } });
    await act(async () => { await jest.advanceTimersByTimeAsync(500); });
    await rerender({ lat: 12 });
    await act(async () => { await jest.advanceTimersByTimeAsync(500); });
    await act(async () => resolvers[1]!({ ...okZone, zone: 'B' }));
    await act(async () => resolvers[0]!({ ...okZone, zone: 'A' })); // late, stale
    expect(result.current.zone).toMatchObject({ zone: 'B' });
  });
});

describe('PinView', () => {
  const en = t('en').pin;
  const base = { lang: 'en' as const, state: 'ok' as const, zone: okZone, locationDenied: false, onUseLocation: jest.fn(), onConfirm: jest.fn(), map: null };
  it('shows zone and fee line and enables Confirm', async () => {
    await render(<PinView {...base} />);
    expect(screen.getByText(new RegExp('₹10'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.confirm }));
    expect(base.onConfirm).toHaveBeenCalled();
  });
  it('Confirm is disabled while the server answer is loading', async () => {
    const onConfirm = jest.fn();
    await render(<PinView {...base} state="loading" zone={null} onConfirm={onConfirm} />);
    await fireEvent.press(screen.getByRole('button', { name: en.confirm }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
  it('permission denied still lets the map be used and shows the message', async () => {
    await render(<PinView {...base} locationDenied />);
    expect(screen.getByText(en.denied)).toBeTruthy();
    expect(screen.getByRole('button', { name: en.confirm })).toBeTruthy();
  });
  it('outside the area says so and does not allow Confirm', async () => {
    const onConfirm = jest.fn();
    await render(<PinView {...base} state="outside" zone={null} onConfirm={onConfirm} />);
    expect(screen.getByText(en.outside)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.confirm }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

// M14.7j (design 4): place line under the pin, "We deliver here" and the distance chip, back button, tooltip.
describe('PinView matches design 4', () => {
  const en = t('en').pin;
  const base = { lang: 'en' as const, state: 'ok' as const, zone: okZone, locationDenied: false, onUseLocation: jest.fn(), onConfirm: jest.fn(), map: null };
  it('names the place and shows the delivery chips', async () => {
    await render(<PinView {...base} place="Amman Kovil Street, Melur" />);
    expect(screen.getByText('Amman Kovil Street, Melur')).toBeTruthy();
    expect(screen.getByText(en.weDeliver)).toBeTruthy();
    expect(screen.getByText(en.kmZone.replace('{km}', String(okZone.km)).replace('{zone}', okZone.zone))).toBeTruthy();
  });
  it('without a place yet it asks to set the pin', async () => {
    await render(<PinView {...base} state="loading" zone={null} place={null} />);
    expect(screen.getByText(en.setPin)).toBeTruthy();
  });
  it('shows the "your order comes here" tooltip and a back button', async () => {
    const onBack = jest.fn();
    await render(<PinView {...base} onBack={onBack} />);
    expect(screen.getByText(en.tipTitle)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('en').shell.back }));
    expect(onBack).toHaveBeenCalled();
  });
});
