import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';
import { t, type RiderRun } from '@sampath/shared';
import type { OrderDetail, RiderPosition } from '@sampath/api';
import { makeSharer, SHARE_TASK, type SharePort } from '../src/features/rider/shareLocation';
import { RunView } from '../src/features/rider/RunView';
import { useRiderPosition } from '../src/features/order/useRiderPosition';
import { RiderMap } from '../src/features/order/RiderMap';
import { OrderStatusView } from '../src/features/order/OrderStatusView';

// D-037 (Krishna, 22 Dec 2026): the rider's phone shares its place during a run; the customer follows it on a map.
jest.setTimeout(30_000);
const mockFit = jest.fn();
let mockSelf: boolean | undefined;
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  class MapView extends React.Component {
    componentDidMount() { this.props.onMapReady?.(); }
    fitToCoordinates(...a: unknown[]) { mockFit(...a); }
    animateToRegion() {}
    render() {
      mockSelf = this.props.showsUserLocation;
      return React.createElement(View, { testID: 'native-map' }, this.props.children);
    }
  }
  const Marker = (p: { coordinate: { latitude: number; longitude: number } }) => React.createElement(View, { testID: `marker-${p.coordinate.latitude},${p.coordinate.longitude}` });
  return { __esModule: true, default: MapView, Marker };
});
beforeEach(() => jest.clearAllMocks());

const reading = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } });
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); });

describe('makeSharer: the rider shares while an order is out', () => {
  const setup = (over: Partial<SharePort> = {}, send = jest.fn().mockResolvedValue(true)) => {
    const remove = jest.fn();
    let watched: ((p: ReturnType<typeof reading>) => void) | null = null;
    let started = false;
    const port: SharePort = {
      requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
      startLocationUpdatesAsync: jest.fn(async () => { started = true; }),
      hasStartedLocationUpdatesAsync: jest.fn(async () => started),
      stopLocationUpdatesAsync: jest.fn(async () => { started = false; }),
      watchPositionAsync: jest.fn(async (_o, cb) => { watched = cb; return { remove }; }),
      ...over,
    };
    const sharer = makeSharer({ port, send, notice: () => ({ title: 'T', body: 'B' }) });
    return { port, send, remove, sharer, watched: () => watched };
  };

  it('keeps going behind Google Maps, with a notice the rider can see', async () => {
    const x = setup();
    await x.sharer.start();
    expect(x.sharer.state()).toBe('on');
    const [task, o] = (x.port.startLocationUpdatesAsync as jest.Mock).mock.calls[0];
    expect(task).toBe(SHARE_TASK);
    expect(o.foregroundService).toMatchObject({ notificationTitle: 'T', notificationBody: 'B', killServiceOnDestroy: true });
    expect(x.port.watchPositionAsync).not.toHaveBeenCalled();
    await x.sharer.onReadings([reading(11, 78), reading(11.19, 78.87)]);
    expect(x.send.mock.calls).toEqual([[11.19, 78.87]]); // only the newest
  });
  it('a phone build that cannot do that shares while the app is open', async () => {
    const x = setup({ startLocationUpdatesAsync: jest.fn().mockRejectedValue(new Error('not in Expo Go')) });
    await x.sharer.start();
    expect(x.sharer.state()).toBe('on');
    x.watched()!(reading(11.2, 78.9));
    await settle();
    expect(x.send).toHaveBeenCalledWith(11.2, 78.9);
    await x.sharer.stop();
    expect(x.remove).toHaveBeenCalledTimes(1);
    expect(x.sharer.state()).toBe('off');
  });
  it('starting twice shares once', async () => {
    const x = setup();
    await Promise.all([x.sharer.start(), x.sharer.start()]);
    expect(x.port.startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
  });
  it('stops when the server says that nothing is out any more', async () => {
    const x = setup({}, jest.fn().mockResolvedValue(false));
    await x.sharer.start();
    await x.sharer.onReadings([reading(11, 78)]);
    await settle();
    expect(x.port.stopLocationUpdatesAsync).toHaveBeenCalledWith(SHARE_TASK);
    expect(x.sharer.state()).toBe('off');
  });
  it('stops when the rider is not allowed or signed out; keeps going when the network is down', async () => {
    const x = setup({}, jest.fn().mockRejectedValueOnce(new Error('Network request failed')).mockRejectedValueOnce(new Error('not_allowed')));
    await x.sharer.start();
    await x.sharer.onReadings([reading(11, 78)]);
    expect(x.sharer.state()).toBe('on');
    await x.sharer.onReadings([reading(11, 78)]);
    await settle();
    expect(x.sharer.state()).toBe('off');
  });
  it('does not pile up readings while one is still being sent, and sends none after stop', async () => {
    let done: (v: boolean) => void = () => {};
    const x = setup({}, jest.fn(() => new Promise<boolean>((r) => { done = r; })));
    await x.sharer.start();
    void x.sharer.onReadings([reading(11, 78)]);
    void x.sharer.onReadings([reading(12, 78)]);
    expect(x.send).toHaveBeenCalledTimes(1);
    await act(async () => done(true));
    await x.sharer.stop();
    await x.sharer.onReadings([reading(13, 78)]);
    expect(x.send).toHaveBeenCalledTimes(1);
  });
  it('after an app restart, a location service that nobody asked for is switched off', async () => {
    const x = setup({ hasStartedLocationUpdatesAsync: jest.fn().mockResolvedValue(true) });
    await x.sharer.onReadings([reading(11, 78)]); // Android wakes the task, but no run is open
    await settle();
    expect(x.send).not.toHaveBeenCalled();
    expect(x.port.stopLocationUpdatesAsync).toHaveBeenCalledWith(SHARE_TASK);
  });
  it('a reading that arrives while sharing is starting does not switch it off', async () => {
    let allow: (v: { granted: boolean }) => void = () => {};
    const x = setup({ requestForegroundPermissionsAsync: jest.fn(() => new Promise<{ granted: boolean }>((r) => { allow = r; })) });
    const started = x.sharer.start();
    await settle();
    await x.sharer.onReadings([reading(11, 78)]);
    allow({ granted: true });
    await started;
    await settle();
    expect(x.sharer.state()).toBe('on');
    expect(x.port.stopLocationUpdatesAsync).not.toHaveBeenCalled();
  });
  it('signing out during the permission question ends it, and a later run can share again', async () => {
    let allow: (v: { granted: boolean }) => void = () => {};
    const ask = jest.fn().mockImplementationOnce(() => new Promise<{ granted: boolean }>((r) => { allow = r; })).mockResolvedValue({ granted: true });
    const x = setup({ requestForegroundPermissionsAsync: ask });
    const started = x.sharer.start();
    await settle();
    const stopped = x.sharer.stop();
    allow({ granted: true });
    await Promise.all([started, stopped]);
    expect(x.sharer.state()).toBe('off');
    await x.sharer.onReadings([reading(11, 78)]);
    expect(x.send).not.toHaveBeenCalled();
    await x.sharer.start();
    expect(x.sharer.state()).toBe('on');
  });
  it('permission refused: says so, and can be tried again', async () => {
    const x = setup({ requestForegroundPermissionsAsync: jest.fn().mockResolvedValueOnce({ granted: false }).mockResolvedValue({ granted: true }) });
    const seen: string[] = [];
    x.sharer.subscribe(() => seen.push(x.sharer.state()));
    await x.sharer.start();
    expect(x.sharer.state()).toBe('denied');
    expect(x.port.startLocationUpdatesAsync).not.toHaveBeenCalled();
    await x.sharer.start();
    expect(seen).toEqual(['denied', 'on']);
  });
  it('location switched off on the phone: "error"', async () => {
    const no = jest.fn().mockRejectedValue(new Error('location services are off'));
    const x = setup({ startLocationUpdatesAsync: no, watchPositionAsync: no });
    await x.sharer.start();
    expect(x.sharer.state()).toBe('error');
  });
});

describe('RunView tells the rider', () => {
  const s = t('en').riderRun;
  const run = (status: 'billed' | 'out'): RiderRun => ({ orders: [{ order_id: 1, status, village: 'Melur', landmark: null, km: 1, total: 10, pay_mode: 'cash', paid_upi: 0, paid_cash: 0, name: 'A', phone: null }], delivered: 0, collected: 0, to_collect: 10 });
  const base = { lang: 'en' as const, dateLabel: '', stale: false, loading: false, error: false, loadFailed: false, onLoadAll: jest.fn(), onLoadOne: jest.fn(), onOpenStop: jest.fn(), onEnd: jest.fn(), onRetry: jest.fn(), onShare: jest.fn() };
  it('that the place is shared, only while an order is out', async () => {
    const { rerender } = await render(<RunView {...base} run={run('out')} sharing="on" />);
    expect(screen.getByText(s.sharingOn)).toBeTruthy();
    await rerender(<RunView {...base} run={run('billed')} sharing="off" />);
    expect(screen.queryByText(s.sharingOn)).toBeNull();
    expect(screen.queryByText(s.sharingOff)).toBeNull();
  });
  it('that it is off, with a button to turn it on', async () => {
    await render(<RunView {...base} run={run('out')} sharing="denied" />);
    expect(screen.getByText(s.sharingOff)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.turnOn }));
    expect(base.onShare).toHaveBeenCalledTimes(1);
  });
});

describe('useRiderPosition: the customer follows', () => {
  const pos = (over: Partial<RiderPosition> = {}): RiderPosition => ({ rider: { lat: 11.19, lng: 78.87 }, house: { lat: 11.2, lng: 78.9 }, secondsAgo: 5, ...over });
  let appState: ((s: AppStateStatus) => void)[] = [];
  beforeEach(() => {
    jest.useFakeTimers();
    appState = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, cb) => { appState.push(cb as never); return { remove: () => { appState = appState.filter((x) => x !== cb); } } as never; });
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
  const tick = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

  it('asks only while the order is out, then every 15 seconds', async () => {
    const api = { riderPosition: jest.fn().mockResolvedValue(pos()) };
    const { result, rerender, unmount } = await renderHook(({ active }: { active: boolean }) => useRiderPosition({ api, orderId: 7, active }), { initialProps: { active: false } });
    await tick(30_000);
    expect(api.riderPosition).not.toHaveBeenCalled();
    await rerender({ active: true });
    await tick(0);
    expect(api.riderPosition).toHaveBeenCalledWith(7);
    expect(result.current?.rider).toEqual({ lat: 11.19, lng: 78.87 });
    await tick(15_000);
    expect(api.riderPosition).toHaveBeenCalledTimes(2);
    await rerender({ active: false });
    expect(result.current).toBeNull();
    await unmount();
    await tick(60_000);
    expect(api.riderPosition).toHaveBeenCalledTimes(2);
  });
  it('when the network drops the last place stays, and its age grows', async () => {
    const api = { riderPosition: jest.fn().mockResolvedValueOnce(pos()).mockRejectedValue(new Error('net')) };
    const { result } = await renderHook(() => useRiderPosition({ api, orderId: 7, active: true }));
    await tick(0);
    await tick(60_000);
    expect(result.current?.rider.lat).toBe(11.19);
    expect(result.current!.secondsAgo).toBeGreaterThanOrEqual(65);
  });
  it('rests while the app is in the background and asks at once on return', async () => {
    const api = { riderPosition: jest.fn().mockResolvedValue(pos()) };
    await renderHook(() => useRiderPosition({ api, orderId: 7, active: true }));
    await tick(0);
    await act(async () => { for (const f of appState) f('background'); });
    await tick(60_000);
    expect(api.riderPosition).toHaveBeenCalledTimes(1);
    await act(async () => { for (const f of appState) f('active'); });
    await tick(0);
    expect(api.riderPosition).toHaveBeenCalledTimes(2);
  });
  it('null from the server (nothing shared) shows no map', async () => {
    const api = { riderPosition: jest.fn().mockResolvedValueOnce(pos()).mockResolvedValue(null) };
    const { result } = await renderHook(() => useRiderPosition({ api, orderId: 7, active: true }));
    await tick(0);
    await tick(15_000);
    expect(result.current).toBeNull();
  });
});

describe('RiderMap and the order page', () => {
  const s = t('en').orderPage;
  const p: RiderPosition = { rider: { lat: 11.18, lng: 78.9 }, house: { lat: 11.2, lng: 78.9 }, secondsAgo: 10 };
  it('marks the rider and the house, not the customer, and says how far', async () => {
    const { rerender } = await render(<RiderMap lang="en" pos={p} />);
    expect(screen.getByTestId('marker-11.18,78.9')).toBeTruthy();
    expect(screen.getByTestId('marker-11.2,78.9')).toBeTruthy();
    expect(mockSelf).toBe(false);
    expect(mockFit).toHaveBeenCalledTimes(1);
    expect(screen.getByText(s.riderAway.replace('{d}', '2.2 km'))).toBeTruthy();
    await rerender(<RiderMap lang="en" pos={{ ...p, secondsAgo: 190 }} />);
    expect(screen.getByText(`${s.riderAway.replace('{d}', '2.2 km')} · ${s.minutesAgo.replace('{n}', '3')}`)).toBeTruthy();
  });
  it('an address without a pin still shows the rider', async () => {
    await render(<RiderMap lang="en" pos={{ ...p, house: null }} />);
    expect(screen.getByTestId('marker-11.18,78.9')).toBeTruthy();
    expect(screen.getByText(s.riderComing)).toBeTruthy();
  });
  it('the order page shows the map only while the order is out', async () => {
    const detail = (status: string) => ({ order: { id: 42, kind: 'items', status, slot_day: '2027-01-04', slot_part: 'evening', total: 1, bill_no: null, missing_rule: 'call', created_at: '2027-01-04T05:00:00Z', rider_name: 'Murugan', rider_phone: '+91', shop_phone: null, est_total: 1, final_total: 1 }, items: [], events: [] }) as unknown as OrderDetail;
    const base = { lang: 'en' as const, error: false, today: '2027-01-04', onRetry: jest.fn(), onCall: jest.fn(), onEdit: jest.fn(), riderMap: <Text>RIDERMAP</Text> };
    const { rerender } = await render(<OrderStatusView {...base} detail={detail('out')} />);
    expect(screen.getByText('RIDERMAP')).toBeTruthy();
    await rerender(<OrderStatusView {...base} detail={detail('delivered')} />);
    expect(screen.queryByText('RIDERMAP')).toBeNull();
  });
});
