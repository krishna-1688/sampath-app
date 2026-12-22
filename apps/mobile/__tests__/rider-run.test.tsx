import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t, type RiderRun, type RunStop } from '@sampath/shared';
import { useRiderRun } from '../src/features/rider/useRiderRun';
import { RunView } from '../src/features/rider/RunView';

jest.setTimeout(30000);
const en = t('en').riderRun;
const stop = (id: number, status: RunStop['status'], extra: Partial<RunStop> = {}): RunStop => ({ order_id: id, status, village: 'Melur', landmark: 'Temple', km: 0.6, total: 752, pay_mode: 'upi', paid_upi: 0, paid_cash: 0, name: `Cust${id}`, phone: null, ...extra });
const run = (orders: RunStop[]): RiderRun => ({ orders, delivered: orders.filter((o) => o.status === 'delivered').length, collected: 1410, to_collect: 6020 });

describe('useRiderRun', () => {
  it('loads the run and saves it for offline use', async () => {
    const r = run([stop(1, 'out')]);
    const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(undefined) };
    const { result } = await renderHook(() => useRiderRun({ api: { run: jest.fn().mockResolvedValue(r), markLoaded: jest.fn() }, cache }));
    await act(async () => {});
    expect(result.current.run).toEqual(r);
    expect(result.current.stale).toBe(false);
    expect(cache.set).toHaveBeenCalledWith(r);
  });
  it('with no network it shows the last saved run and says so', async () => {
    const saved = run([stop(1, 'out')]);
    const cache = { get: jest.fn().mockResolvedValue(saved), set: jest.fn() };
    const { result } = await renderHook(() => useRiderRun({ api: { run: jest.fn().mockRejectedValue(new Error('network')), markLoaded: jest.fn() }, cache }));
    await act(async () => {});
    expect(result.current.run).toEqual(saved);
    expect(result.current.stale).toBe(true);
    expect(result.current.error).toBe(false);
  });
  it('with no network and nothing saved it reports an error', async () => {
    const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
    const { result } = await renderHook(() => useRiderRun({ api: { run: jest.fn().mockRejectedValue(new Error('network')), markLoaded: jest.fn() }, cache }));
    await act(async () => {});
    expect(result.current.error).toBe(true);
  });
  it('loading the van sends only the billed orders, then reloads', async () => {
    const before = run([stop(1, 'billed'), stop(2, 'out'), stop(3, 'billed')]);
    const after = run([stop(1, 'out'), stop(2, 'out'), stop(3, 'out')]);
    const runFn = jest.fn().mockResolvedValueOnce(before).mockResolvedValueOnce(after);
    const markLoaded = jest.fn().mockResolvedValue({ done: [1, 3], failed: [] });
    const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
    const { result } = await renderHook(() => useRiderRun({ api: { run: runFn, markLoaded }, cache }));
    await act(async () => {});
    await act(async () => { await result.current.loadAll(); });
    expect(markLoaded).toHaveBeenCalledWith([1, 3]);
    expect(result.current.run).toEqual(after);
    expect(result.current.loadFailed).toBe(false);
  });
  it('a failed load is reported and the run is still reloaded', async () => {
    const r = run([stop(1, 'billed')]);
    const runFn = jest.fn().mockResolvedValue(r);
    const markLoaded = jest.fn().mockResolvedValue({ done: [], failed: [1] });
    const { result } = await renderHook(() => useRiderRun({ api: { run: runFn, markLoaded }, cache: { get: jest.fn().mockResolvedValue(null), set: jest.fn() } }));
    await act(async () => {});
    await act(async () => { await result.current.loadOne(1); });
    expect(markLoaded).toHaveBeenCalledWith([1]);
    expect(result.current.loadFailed).toBe(true);
    expect(runFn).toHaveBeenCalledTimes(2);
  });
});

const base = { lang: 'en' as const, dateLabel: 'Thu 17 Dec', stale: false, loading: false, error: false, loadFailed: false,
  onLoadAll: jest.fn(), onLoadOne: jest.fn(), onOpenStop: jest.fn(), onEnd: jest.fn(), onRetry: jest.fn() };

describe('RunView (design R1)', () => {
  it('a customer without a name is listed by phone number', async () => {
    await render(<RunView {...base} run={run([stop(1, 'out', { name: null, phone: '+919876500001' })])} />);
    expect(screen.getByText('+919876500001')).toBeTruthy();
  });
  const orders = [stop(1, 'delivered', { paid_upi: 640, pay_mode: 'upi', km: 0.3 }), stop(2, 'delivered', { paid_cash: 770, pay_mode: 'cash', km: 0.5 }), stop(3, 'out', { km: 0.6 }), stop(4, 'out', { pay_mode: 'cash', total: 1260, km: 1.1 })];
  it('shows the three totals, the stops, NEXT on the first open one, and the pay tags', async () => {
    await render(<RunView {...base} run={run(orders)} />);
    expect(screen.getByText('2 / 4')).toBeTruthy();
    expect(screen.getByText('₹1,410')).toBeTruthy();
    expect(screen.getByText('₹6,020')).toBeTruthy();
    expect(screen.getByText(en.next)).toBeTruthy();
    expect(screen.getByText(en.upiPaid)).toBeTruthy();
    expect(screen.getByText(en.cashPaid)).toBeTruthy();
    expect(screen.getByText(en.totalKm.replace('{km}', '2.5'))).toBeTruthy();
    expect(screen.getByRole('button', { name: en.goTo.replace('{n}', '3') })).toBeTruthy();
  });
  it('End run is disabled while a stop is open and works when all are done', async () => {
    const { rerender } = await render(<RunView {...base} run={run(orders)} />);
    await fireEvent.press(screen.getByRole('button', { name: en.endRun }));
    expect(base.onEnd).not.toHaveBeenCalled();
    await rerender(<RunView {...base} run={run([stop(1, 'delivered'), stop(2, 'returned')])} />);
    await fireEvent.press(screen.getByRole('button', { name: en.endRun }));
    expect(base.onEnd).toHaveBeenCalled();
  });
  it('tapping a stop opens it; the go-to button opens the next stop', async () => {
    const onOpenStop = jest.fn();
    await render(<RunView {...base} onOpenStop={onOpenStop} run={run(orders)} />);
    await fireEvent.press(screen.getByRole('button', { name: en.goTo.replace('{n}', '3') }));
    expect(onOpenStop).toHaveBeenLastCalledWith(3);
    await fireEvent.press(screen.getByText('Cust4'));
    expect(onOpenStop).toHaveBeenLastCalledWith(4);
  });
  it('billed orders show the loading banner and the load buttons', async () => {
    const onLoadAll = jest.fn();
    const onLoadOne = jest.fn();
    await render(<RunView {...base} onLoadAll={onLoadAll} onLoadOne={onLoadOne} run={run([stop(1, 'billed'), stop(2, 'out')])} />);
    expect(screen.getByText(en.someLoaded.replace('{loaded}', '1').replace('{total}', '2'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.loadAll }));
    expect(onLoadAll).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: `${en.load} Cust1` }));
    expect(onLoadOne).toHaveBeenCalledWith(1);
  });
  it('when everything is loaded the banner says so and has no load-all button', async () => {
    await render(<RunView {...base} run={run([stop(1, 'out'), stop(2, 'out')])} />);
    expect(screen.getByText(en.allLoaded.replace('{n}', '2'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: en.loadAll })).toBeNull();
  });
  it('says how many actions are waiting to be sent', async () => {
    await render(<RunView {...base} waiting={2} run={run([stop(1, 'out')])} />);
    expect(screen.getByText(en.waiting.replace('{n}', '2'))).toBeTruthy();
  });
  it('shows the offline note, the empty message and the error with retry', async () => {
    const { rerender } = await render(<RunView {...base} stale run={run([stop(1, 'out')])} />);
    expect(screen.getByText(en.offline)).toBeTruthy();
    await rerender(<RunView {...base} run={run([])} />);
    expect(screen.getByText(en.empty)).toBeTruthy();
    await rerender(<RunView {...base} run={null} error />);
    await fireEvent.press(screen.getByRole('button', { name: en.retry }));
    expect(base.onRetry).toHaveBeenCalled();
  });
});
