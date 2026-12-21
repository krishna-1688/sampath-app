import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { OrderRow } from '@sampath/api';
import { useOrders } from '../src/features/orders/useOrders';
import { OrdersView } from '../src/features/orders/OrdersView';

jest.setTimeout(30000);
const en = t('en').ordersPage;
const row = (id: number, status: string, over: Partial<OrderRow> = {}): OrderRow => ({ id, kind: 'items', status, slot_day: '2027-01-04', slot_part: 'evening', total: 276, bill_no: null, created_at: `2027-01-04T10:${String(60 - (id % 60)).padStart(2, '0')}:00+00:00`, item_count: 3, ...over });
const page = (from: number, n: number) => Array.from({ length: n }, (_, i) => row(from - i, 'delivered'));

describe('useOrders', () => {
  it('loads the first page, then the next 20 from the last row; a short page ends the list', async () => {
    const myOrders = jest.fn().mockResolvedValueOnce(page(100, 20)).mockResolvedValueOnce(page(80, 5));
    const { result } = await renderHook(() => useOrders({ api: { myOrders }, kind: 'items' }));
    await waitFor(() => expect(result.current.rows).toHaveLength(20));
    expect(result.current.hasMore).toBe(true);
    await act(async () => { await result.current.loadMore(); });
    expect(myOrders).toHaveBeenLastCalledWith('items', { created_at: page(100, 20)[19]!.created_at, id: 81 });
    expect(result.current.rows).toHaveLength(25);
    expect(result.current.hasMore).toBe(false);
  });
  it('a realtime change updates the status chip without a manual refresh', async () => {
    let fire: () => void = () => {};
    const subscribe = jest.fn((cb: () => void) => { fire = cb; return () => undefined; });
    const myOrders = jest.fn().mockResolvedValueOnce([row(1, 'placed')]).mockResolvedValueOnce([row(1, 'picking')]);
    const { result } = await renderHook(() => useOrders({ api: { myOrders }, kind: 'items', subscribe }));
    await waitFor(() => expect(result.current.rows[0]?.status).toBe('placed'));
    await act(async () => fire());
    await waitFor(() => expect(result.current.rows[0]?.status).toBe('picking'));
  });
  it('unsubscribes on unmount', async () => {
    const off = jest.fn();
    const { unmount } = await renderHook(() => useOrders({ api: { myOrders: jest.fn().mockResolvedValue([]) }, kind: 'items', subscribe: () => off }));
    await unmount();
    expect(off).toHaveBeenCalled();
  });
  it('reports an error and can retry', async () => {
    const myOrders = jest.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValueOnce([row(1, 'placed')]);
    const { result } = await renderHook(() => useOrders({ api: { myOrders }, kind: 'items' }));
    await waitFor(() => expect(result.current.error).toBe(true));
    await act(async () => { await result.current.reload(); });
    expect(result.current.error).toBe(false);
    expect(result.current.rows).toHaveLength(1);
  });
});

const base = { lang: 'en' as const, tab: 'items' as const, rows: [] as OrderRow[], loading: false, error: false, hasMore: false,
  onTab: jest.fn(), onLoadMore: jest.fn(), onRetry: jest.fn(), onOpen: jest.fn(), onRepeat: jest.fn(), onBill: jest.fn(), onBack: jest.fn() };

describe('OrdersView', () => {
  it('shows the status chip, total and item count for each order', async () => {
    await render(<OrdersView {...base} rows={[row(7, 'picking'), row(8, 'delivered')]} />);
    expect(screen.getByText(en.chip.picking)).toBeTruthy();
    expect(screen.getByText(en.chip.delivered)).toBeTruthy();
    expect(screen.getByText(en.order.replace('{n}', '7'))).toBeTruthy();
  });
  it('a priced list shows NEEDS YOUR OK', async () => {
    await render(<OrdersView {...base} tab="list" rows={[row(9, 'priced', { kind: 'list' })]} />);
    expect(screen.getByText(en.chip.needs_ok)).toBeTruthy();
  });
  it('Order again only on delivered orders; See bill only when billed', async () => {
    const onRepeat = jest.fn();
    await render(<OrdersView {...base} onRepeat={onRepeat} rows={[row(1, 'delivered', { bill_no: 'SD-1' }), row(2, 'placed')]} />);
    expect(screen.getAllByRole('button', { name: en.repeat })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: en.seeBill })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: en.repeat }));
    expect(onRepeat).toHaveBeenCalledWith(1);
  });
  it('tabs switch, empty states differ by tab, Show more appears only with more pages', async () => {
    const onTab = jest.fn(), onLoadMore = jest.fn();
    await render(<OrdersView {...base} onTab={onTab} onLoadMore={onLoadMore} hasMore rows={[row(1, 'placed')]} />);
    await fireEvent.press(screen.getByRole('tab', { name: en.tabLists }));
    expect(onTab).toHaveBeenCalledWith('list');
    await fireEvent.press(screen.getByRole('button', { name: en.loadMore }));
    expect(onLoadMore).toHaveBeenCalled();
  });
  it('empty and error states', async () => {
    const { rerender } = await render(<OrdersView {...base} />);
    expect(screen.getByText(en.empty)).toBeTruthy();
    await rerender(<OrdersView {...base} tab="list" />);
    expect(screen.getByText(en.emptyLists)).toBeTruthy();
    await rerender(<OrdersView {...base} error />);
    await fireEvent.press(screen.getByRole('button', { name: en.retry }));
    expect(base.onRetry).toHaveBeenCalled();
  });
  it('opening an order reports its id', async () => {
    const onOpen = jest.fn();
    await render(<OrdersView {...base} onOpen={onOpen} rows={[row(5, 'out')]} />);
    await fireEvent.press(screen.getByRole('button', { name: en.open + ' 5' }));
    expect(onOpen).toHaveBeenCalledWith(5);
  });
});

// M14.7h (design 23): ON THE WAY / EARLIER sections, a progress bar, arrival line, dated history.
describe('OrdersView matches design 23', () => {
  const now = new Date('2027-01-04T06:00:00Z'); // 11:30 IST
  it('splits orders into On the way and Earlier', async () => {
    await render(<OrdersView {...base} now={now} rows={[row(9, 'out'), row(8, 'delivered')]} />);
    expect(screen.getByText(en.onTheWay)).toBeTruthy();
    expect(screen.getByText(en.earlier)).toBeTruthy();
  });
  it('an active order shows items, total and day, a 5-step bar and when it arrives', async () => {
    await render(<OrdersView {...base} now={now} rows={[row(9, 'out', { item_count: 4, total: 752 })]} />);
    expect(screen.getByText(`${en.items.replace('{n}', '4')} · ₹752 · ${t('en').slotSheet.today}`)).toBeTruthy();
    expect(screen.getByLabelText(en.progress.replace('{n}', '4'))).toBeTruthy();
    expect(screen.getByText(en.arrivingBy.replace('{time}', '7 PM'))).toBeTruthy();
  });
  it('a priced list says the bill is ready and asks for approval', async () => {
    await render(<OrdersView {...base} now={now} tab="list" rows={[row(9, 'priced', { kind: 'list', total: 2340 })]} />);
    expect(screen.getByText(en.billReady.replace('{amount}', '₹2,340'))).toBeTruthy();
  });
  it('delivered orders show the day they came', async () => {
    await render(<OrdersView {...base} now={now} rows={[row(8, 'delivered', { slot_day: '2026-12-02', item_count: 12, total: 1180 })]} />);
    expect(screen.getByText(`${en.deliveredOn.replace('{date}', '2 Dec')} · ${en.items.replace('{n}', '12')} · ₹1,180`)).toBeTruthy();
  });
  it('cancelled orders show the day they were cancelled', async () => {
    await render(<OrdersView {...base} now={now} rows={[row(7, 'cancelled', { created_at: '2026-11-09T05:00:00+00:00' })]} />);
    expect(screen.getByText(en.cancelledOn.replace('{date}', '9 Nov'))).toBeTruthy();
  });
});
