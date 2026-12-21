import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { RpcError, type PlacedOrder } from '@sampath/api';
import { usePlaceOrder } from '../src/features/checkout/usePlaceOrder';
import { PlacedView } from '../src/features/checkout/PlacedView';
import { useCart } from '../src/stores/cart';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const ok: PlacedOrder = { order_id: 12, slot_day: '2027-01-04', slot_part: 'evening', total: 550, fee: 0, moved_from: null, repeat: false };
const input = { addressId: 'a1', missingRule: 'call' as const, payMode: 'upi' as const };
beforeEach(() => { useCart.getState().clear(); useCart.getState().change({ variantId: 'v1', productId: 'p1' }, 2); });

describe('usePlaceOrder', () => {
  it('a double tap sends one request', async () => {
    let release: (v: PlacedOrder) => void = () => {};
    const placeOrder = jest.fn(() => new Promise<PlacedOrder>((r) => (release = r)));
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder } as never, ...input }));
    await act(async () => { void result.current.place(); void result.current.place(); });
    expect(placeOrder).toHaveBeenCalledTimes(1);
    await act(async () => release(ok));
    await waitFor(() => expect(result.current.state).toBe('done'));
  });
  it('success clears the cart and keeps the order', async () => {
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder: jest.fn().mockResolvedValue(ok) } as never, ...input }));
    await act(async () => { await result.current.place(); });
    expect(useCart.getState().cart).toHaveLength(0);
    expect(result.current.order?.order_id).toBe(12);
  });
  it('sends ids and quantities of the cart, not prices', async () => {
    const placeOrder = jest.fn().mockResolvedValue(ok);
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder } as never, ...input }));
    await act(async () => { await result.current.place(); });
    expect(placeOrder.mock.calls[0]![0].cart).toEqual([{ variantId: 'v1', productId: 'p1', qty: 2 }]);
  });
  it('moved_from asks the customer to look at the new slot first; the cart is already cleared', async () => {
    const moved = { ...ok, moved_from: { day: '2027-01-04', part: 'evening' as const }, slot_day: '2027-01-05', slot_part: 'morning' as const };
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder: jest.fn().mockResolvedValue(moved) } as never, ...input }));
    await act(async () => { await result.current.place(); });
    expect(result.current.state).toBe('moved');
    expect(useCart.getState().cart).toHaveLength(0);
    await act(async () => result.current.acceptMove());
    expect(result.current.state).toBe('done');
  });
  it('after a network failure the retry uses the same key, so no duplicate order', async () => {
    const keys: string[] = [];
    let fail = true;
    const placeOrder = jest.fn(async (i: { key: string }) => { keys.push(i.key); if (fail) { fail = false; throw new Error('network'); } return { ...ok, repeat: true }; });
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder } as never, ...input }));
    await act(async () => { await result.current.place(); });
    expect(result.current.state).toBe('error');
    expect(useCart.getState().cart).toHaveLength(1); // nothing lost
    await act(async () => { await result.current.place(); });
    expect(keys[0]).toBe(keys[1]);
    expect(result.current.state).toBe('done');
  });
  it('a definite rejection gives a code and the next try uses a new key', async () => {
    const keys: string[] = [];
    const placeOrder = jest.fn(async (i: { key: string }) => { keys.push(i.key); throw new RpcError('place_order', 'below_min'); });
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder } as never, ...input }));
    await act(async () => { await result.current.place(); });
    expect(result.current.errorCode).toBe('below_min');
    await act(async () => { await result.current.place(); });
    expect(keys[0]).not.toBe(keys[1]);
  });
});

describe('PlacedView', () => {
  const props = { lang: 'en' as const, order: ok, today: '2027-01-04', payMode: 'upi' as const, missingRule: 'call' as const, onTrack: jest.fn(), onHome: jest.fn() };
  it('shows the order number, slot, total and the "change or cancel until we start picking" line', async () => {
    await render(<PlacedView {...props} />);
    expect(screen.getByText(/12/)).toBeTruthy();
    expect(screen.getByText(t('en').placed.untilPicking)).toBeTruthy();
    expect(screen.getByText('₹550')).toBeTruthy();
  });
  it('shows the slot in both languages', async () => {
    await render(<PlacedView {...props} lang="ta" />);
    expect(screen.getByText(new RegExp(t('ta').slotSheet.evening))).toBeTruthy();
  });
  it('Track and Home buttons work', async () => {
    await render(<PlacedView {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').placed.track }));
    await fireEvent.press(screen.getByRole('button', { name: t('en').placed.home }));
    expect(props.onTrack).toHaveBeenCalled();
    expect(props.onHome).toHaveBeenCalled();
  });
});

describe('usePlaceOrder with a late address', () => {
  it('place(addressId) uses that address when none was known at render time', async () => {
    const placeOrder = jest.fn().mockResolvedValue(ok);
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder } as never, addressId: null, missingRule: 'call', payMode: 'cash' }));
    await act(async () => { await result.current.place('addr-9'); });
    expect(placeOrder.mock.calls[0]![0].addressId).toBe('addr-9');
  });
  it('without any address it does not call the server', async () => {
    const placeOrder = jest.fn();
    const { result } = await renderHook(() => usePlaceOrder({ api: { placeOrder } as never, addressId: null, missingRule: 'call', payMode: 'cash' }));
    await act(async () => { await result.current.place(); });
    expect(placeOrder).not.toHaveBeenCalled();
    expect(result.current.errorCode).toBe('bad_address');
  });
});

// M14.7g (design 16): green header with tick and arrival card, details card, note, two buttons.
describe('PlacedView matches design 16', () => {
  const props = { lang: 'en' as const, order: ok, today: '2027-01-04', payMode: 'upi' as const, missingRule: 'call' as const, onTrack: jest.fn(), onHome: jest.fn(),
    itemCount: 4, address: 'Home · Amman Kovil Street, Melur' };
  const p = t('en').placed;
  it('shows the title in both languages and "Order #N"', async () => {
    await render(<PlacedView {...props} />);
    expect(screen.getByText(p.title)).toBeTruthy();
    expect(screen.getByText(t('ta').placed.title)).toBeTruthy();
    expect(screen.getByText(p.orderNo.replace('{n}', String(ok.order_id)))).toBeTruthy();
  });
  it('lists items, how it is paid, where it goes and the out-of-stock choice', async () => {
    await render(<PlacedView {...props} />);
    expect(screen.getByText(p.itemsN.replace('{n}', '4'))).toBeTruthy();
    expect(screen.getByText(p.payBy.replace('{mode}', t('en').cartPage.payUpi))).toBeTruthy();
    expect(screen.getByText('Home · Amman Kovil Street, Melur')).toBeTruthy();
    expect(screen.getByText(p.missCall)).toBeTruthy();
  });
  it('explains that each item can be watched and the bill comes once packed', async () => {
    await render(<PlacedView {...props} />);
    expect(screen.getByText(p.watchNote)).toBeTruthy();
  });
});
