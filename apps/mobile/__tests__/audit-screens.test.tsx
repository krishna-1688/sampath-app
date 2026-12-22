// Code audit, 22 Dec 2026: defects found by reading the screens, each reproduced here first.
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { istDate, t } from '@sampath/shared';
import type { OrderDetail, Quote } from '@sampath/api';
import RootLayout from '../app/_layout';
import CartScreen from '../app/cart';
import ListSendScreen from '../app/list-send';
import MonthlyListScreen from '../app/monthly-list';
import OtpScreen from '../app/(auth)/otp';
import DetailsScreen from '../app/address/details';
import OrderScreen from '../app/order/[id]';
import EditOrderScreen from '../app/order/[id]/edit';
import ProductScreen from '../app/product/[id]';
import SearchResults from '../app/search-results';
import { AddressesView } from '../src/features/address/AddressesView';
import { useHomeFeed } from '../src/features/home/useHomeFeed';
import { BillView } from '../src/features/order/BillView';
import { OrderStatusView } from '../src/features/order/OrderStatusView';
import { useRiderRun } from '../src/features/rider/useRiderRun';
import { RunView } from '../src/features/rider/RunView';
import { usePinDraft } from '../src/features/address/pinDraft';
import { setAccountService } from '../src/accountService';
import { setAddressService } from '../src/addressService';
import { setAuthService } from '../src/authService';
import { setDiscoveryService } from '../src/discoveryService';
import { setListsService } from '../src/listsService';
import { setOrdersService } from '../src/ordersService';
import { setSession } from '../src/auth/session';
import { bumpAddresses } from '../src/stores/addressVersion';
import { useCart } from '../src/stores/cart';
import { useListPhotoStore } from '../src/stores/listPhotos';

jest.setTimeout(30000);
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismiss: jest.fn(), canGoBack: () => true, canDismiss: () => true };
let mockParams: Record<string, string> = {};
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-router', () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return { Stack, router: { push: (...a: unknown[]) => mockRouter.push(...a), replace: (...a: unknown[]) => mockRouter.replace(...a), back: () => mockRouter.back(), navigate: jest.fn(), dismiss: (n: number) => mockRouter.dismiss(n), canGoBack: () => true, canDismiss: () => true }, useLocalSearchParams: () => mockParams };
});
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(() => Promise.resolve()), hideAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@expo-google-fonts/catamaran', () => ({}));
jest.mock('@expo-google-fonts/hind-madurai', () => ({}));
jest.mock('../src/supabase', () => ({ supabase: null }));
jest.mock('../src/lib/telemetryNative', () => ({ nativeTelemetryConfig: () => ({}) }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../src/i18n', () => ({ ...jest.requireActual('../src/i18n'), useLang: () => 'en', useStrings: () => jest.requireActual('@sampath/shared').t('en'), isLangChosen: () => true, loadLang: () => Promise.resolve() }));

const en = t('en');
const signIn = (role: 'customer' | 'rider' = 'customer', phone = '+919000000001') => setSession({ role, blocked: false, expired: false, phone });
const line = { variant_id: 'v1', product_id: 'p1', name_ta: 'x', name_en: 'Urad dal', size: '1 kg', qty: 2, asked_qty: 2, price: 138, mrp: 150, available: true, line_total: 276, issue: null, image: null };
const quote = (over: Partial<typeof line> & { issue?: unknown } = {}) => ({ zone: 'A', lines: [{ ...line, ...over }], subtotal: 276, mrp_total: 300, savings_vs_mrp: 24, promotions: [], promo_discount: 0, gifts: [], nudges: [], delivery_fee: 0, free_delivery_gap: 0, min_order: 0, below_min: false, total: 276 }) as unknown as Quote;
const placed = { order_id: 31, slot_day: '2027-01-04', slot_part: 'evening' as const, total: 276, fee: 0, moved_from: null, repeat: false };
const discovery = (over: Record<string, unknown> = {}) => setDiscoveryService({ quote: jest.fn().mockResolvedValue(quote()), cartSuggestions: jest.fn().mockResolvedValue([]), homeFeed: jest.fn().mockResolvedValue([]), logView: jest.fn().mockResolvedValue(null), similar: jest.fn().mockResolvedValue([]), ...over } as never);

beforeEach(() => {
  Object.values(mockRouter).forEach((f) => (f as jest.Mock).mockClear?.());
  mockParams = {};
  signIn();
  useCart.getState().clear();
  useCart.getState().change({ variantId: 'v1', productId: 'p1' }, 2);
});
afterEach(() => {
  setAccountService(null); setAddressService(null); setDiscoveryService(null); setListsService(null); setOrdersService(null); setSession(null);
  useListPhotoStore.getState().clear();
  jest.useRealTimers();
});

describe('root layout', () => {
  it('a refreshed login does not throw the rider out of the screen they are on', async () => {
    signIn('rider');
    await render(<RootLayout />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/(rider)'));
    await act(async () => signIn('rider'));
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });
});

describe('cart', () => {
  const press = async () => { await waitFor(() => expect(screen.getByRole('button', { name: en.checkout })).toBeTruthy()); await fireEvent.press(screen.getByRole('button', { name: en.checkout })); };
  it('sends the note the customer typed', async () => {
    const placeOrder = jest.fn().mockResolvedValue(placed);
    discovery();
    setOrdersService({ placeOrder } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a1' }]) } as never);
    await render(<CartScreen />);
    await waitFor(() => expect(screen.getByLabelText(en.cartPage.noteLabel)).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText(en.cartPage.noteLabel), ' ripe tomatoes ');
    await press();
    await waitFor(() => expect(placeOrder).toHaveBeenCalled());
    expect(placeOrder.mock.calls[0]![0]).toMatchObject({ note: 'ripe tomatoes' });
  });
  it('a lost connection shows an error; it does not ask for a new address', async () => {
    discovery();
    setOrdersService({ placeOrder: jest.fn() } as never);
    setAddressService({ mine: jest.fn().mockRejectedValue(new Error('net')) } as never);
    await render(<CartScreen />);
    await press();
    await waitFor(() => expect(screen.getByText(en.placed.errUnknown)).toBeTruthy());
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
  it('shows the new default address after it was changed on another screen', async () => {
    const mine = jest.fn().mockResolvedValueOnce([{ id: 'a', label: 'Home', village: 'Melur', landmark: 'Temple' }]).mockResolvedValue([{ id: 'b', label: 'Parents', village: 'Pudhur', landmark: 'School' }]);
    discovery();
    setAddressService({ mine } as never);
    await render(<CartScreen />);
    await waitFor(() => expect(screen.getByText('Temple, Melur')).toBeTruthy());
    await act(async () => bumpAddresses());
    await waitFor(() => expect(screen.getByText('School, Pudhur')).toBeTruthy());
  });
  it('a line over the limit is brought down to what the server allows, so the order can be placed', async () => {
    discovery({ quote: jest.fn().mockResolvedValue(quote({ qty: 1, issue: 'max_qty' as never })) });
    await render(<CartScreen />);
    await waitFor(() => expect(useCart.getState().qty('v1')).toBe(1));
  });
  it('Add on a suggestion with several sizes opens the size sheet', async () => {
    const v = (id: string, size: string) => ({ id, size, price: 10, mrp: 10, available: true, max_qty: 5, off_pct: 0 });
    discovery({ cartSuggestions: jest.fn().mockResolvedValue([{ id: 'p9', name_ta: 'அ', name_en: 'Rice', brand: null, category_id: 1, image: null, available: true, variants: [v('s1', '1 kg'), v('s5', '5 kg')] }]) });
    await render(<CartScreen />);
    await waitFor(() => expect(screen.getByRole('button', { name: en.item.sizes })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: en.item.sizes }));
    await waitFor(() => expect(screen.getByText('5 kg')).toBeTruthy());
  });
});

describe('photo lists', () => {
  const api = { mySaved: jest.fn().mockResolvedValue([{ id: 's', name: 'Dec', paths: ['u/1.jpg'], note: null, remind_day: 1 }]), submit: jest.fn().mockResolvedValue({ order_id: 5 }) };
  const lists = () => setListsService({ api, uid: async () => 'u', upload: jest.fn(), copy: jest.fn().mockResolvedValue(undefined) } as never);
  beforeEach(() => api.submit.mockClear());
  it('a saved list goes to the default address, not the newest', async () => {
    lists();
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'new' }, { id: 'def', is_default: true }]) } as never);
    await render(<MonthlyListScreen />);
    await waitFor(() => expect(screen.getByText('Dec')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: en.monthly.sendNow }));
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith(expect.objectContaining({ addressId: 'def' })));
  });
  it('a lost connection is not reported as "no address"', async () => {
    lists();
    setAddressService({ mine: jest.fn().mockRejectedValue(new Error('net')) } as never);
    await render(<MonthlyListScreen />);
    await waitFor(() => expect(screen.getByText('Dec')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: en.monthly.sendNow }));
    await waitFor(() => expect(screen.getByText(en.listSend.err.unknown)).toBeTruthy());
  });
  it('sending a list before login opens the login and comes back', async () => {
    lists();
    setSession(null);
    useListPhotoStore.getState().add('file:///1.jpg');
    await render(<ListSendScreen />);
    await fireEvent.press(screen.getByRole('button', { name: en.listSend.send }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(auth)/phone', params: { returnTo: '/list-send' } }));
  });
});

describe('login code', () => {
  const enter = async () => {
    mockParams = { phone: '+919000000001' };
    setAuthService({ verifyCode: jest.fn().mockResolvedValue(undefined), sendCode: jest.fn(), signOut: jest.fn() } as never);
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(en.auth.otp.codeLabel), '123456');
    await fireEvent.changeText(screen.getByLabelText(en.auth.otp.nameLabel), 'Lakshmi');
    await fireEvent.press(screen.getByRole('button', { name: en.auth.otp.confirm }));
  };
  it('saves the name', async () => {
    const saveName = jest.fn().mockResolvedValue('Lakshmi');
    setAccountService({ saveName } as never);
    await enter();
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
    expect(saveName).toHaveBeenCalledWith('Lakshmi');
  });
  it('a name that could not be saved does not block the login', async () => {
    setAccountService({ saveName: jest.fn().mockRejectedValue(new Error('net')) } as never);
    await enter();
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
  });
});

describe('address', () => {
  it('after saving, both address screens close and open screens are told', async () => {
    usePinDraft.getState().set(11, 78);
    setAddressService({ save: jest.fn().mockResolvedValue({ status: 'ok' }) } as never);
    await render(<DetailsScreen />);
    await fireEvent.changeText(screen.getByLabelText(t('en').addrDetails.villageTitle), 'Melur');
    await fireEvent.press(screen.getByRole('radio', { name: en.addrDetails.home }));
    await fireEvent.changeText(screen.getByLabelText(en.addrDetails.landmark), 'Near the temple');
    await fireEvent.press(screen.getByRole('button', { name: en.addrDetails.save }));
    await waitFor(() => expect(mockRouter.dismiss).toHaveBeenCalledWith(2));
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
  it('Back while editing a saved address returns to the list', async () => {
    const a = { id: 'a', label: 'home', village: 'Melur', landmark: 'Temple', zone: 'A', km: 1, fee: 0, min_order: 0, is_default: true };
    await render(<AddressesView lang="en" villages={['Melur']} mainPhone="" addresses={[a]} loading={false} error={null} busy={false} onMakeDefault={jest.fn()} onDelete={jest.fn()} onSave={jest.fn()} onAdd={jest.fn()} onRetry={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: `${en.addresses.edit} ${en.addrDetails.home}` }));
    await fireEvent.press(screen.getByRole('button', { name: en.shell.back }));
    expect(screen.getByText(en.addresses.title)).toBeTruthy();
  });
});

describe('orders', () => {
  it('after the last cut-off, tomorrow\'s delivery is still called tomorrow', async () => {
    jest.useFakeTimers({ now: new Date('2027-01-04T09:00:00Z'), doNotFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] }); // 2:30 PM IST
    mockParams = { id: '7' };
    const order = { id: 7, kind: 'items', status: 'placed', slot_day: '2027-01-05', slot_part: 'morning', total: 276, est_total: 276, final_total: null, created_at: '2027-01-04T08:00:00Z' };
    setOrdersService({ orderDetail: jest.fn().mockResolvedValue({ order, items: [], events: [] }) } as never);
    await render(<OrderScreen />);
    await waitFor(() => expect(screen.getByText(en.orderPage.arrivingOn.replace('{day}', en.slotSheet.tomorrow).replace('{time}', '1 PM'))).toBeTruthy());
  });
  it('the edit screen offers to try again when the order cannot be loaded', async () => {
    mockParams = { id: '7' };
    const orderDetail = jest.fn().mockRejectedValue(new Error('net'));
    setOrdersService({ orderDetail } as never);
    await render(<EditOrderScreen />);
    await waitFor(() => expect(screen.getByRole('button', { name: en.orderPage.retry })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: en.orderPage.retry }));
    expect(orderDetail).toHaveBeenCalledTimes(2);
  });
});

describe('product and search', () => {
  it('a product that cannot be loaded offers to try again', async () => {
    mockParams = { id: 'gone' };
    const product = jest.fn().mockRejectedValue(new Error('net'));
    discovery({ product });
    await render(<ProductScreen />);
    await waitFor(() => expect(screen.getByRole('button', { name: en.cartPage.retry })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: en.cartPage.retry }));
    await waitFor(() => expect(product).toHaveBeenCalledTimes(2));
  });
  it('says so when "Ask the shop" did not go through', async () => {
    mockParams = { q: 'zzz' };
    discovery({ search: jest.fn().mockResolvedValue({ query: 'zzz', items: [], count: 0 }), requestProduct: jest.fn().mockRejectedValue(new Error('net')) });
    await render(<SearchResults />);
    await waitFor(() => expect(screen.getByRole('button', { name: en.results.ask })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: en.results.ask }));
    await waitFor(() => expect(screen.getByText(en.results.askFailed)).toBeTruthy());
    expect(screen.getByRole('button', { name: en.results.ask })).toBeTruthy();
  });
});

describe('rider run', () => {
  it('tells the rider which orders were refused after they left the screen', async () => {
    const onDismissRefused = jest.fn();
    await render(<RunView lang="en" run={null} dateLabel="" stale={false} loading={false} error={false} loadFailed={false} refusedOrders={[7, 9]} onDismissRefused={onDismissRefused}
      onLoadAll={jest.fn()} onLoadOne={jest.fn()} onOpenStop={jest.fn()} onEnd={jest.fn()} onRetry={jest.fn()} />);
    expect(screen.getByText(en.riderRun.refused.replace('{orders}', '#7, #9'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.riderRun.refusedOk }));
    expect(onDismissRefused).toHaveBeenCalled();
  });
});

describe('more findings', () => {
  const detail = (over: Record<string, unknown>, items: unknown[] = []) => ({ order: { id: 7, kind: 'items', status: 'placed', slot_day: '2027-01-05', slot_part: 'morning', total: 276, est_total: 276, final_total: null, created_at: '2027-01-04T08:00:00Z', ...over }, items, events: [] }) as unknown as OrderDetail;
  const status = (d: OrderDetail) => render(<OrderStatusView lang="en" detail={d} error={false} today="2027-01-04" onRetry={jest.fn()} onCall={jest.fn()} onEdit={jest.fn()} />);
  it('a photo list offers only "Cancel": the server refuses changes to its items', async () => {
    await status(detail({}));
    expect(screen.getByRole('button', { name: en.orderPage.edit })).toBeTruthy();
    await status(detail({ kind: 'list', status: 'list_received' }));
    expect(screen.queryByRole('button', { name: en.orderPage.edit })).toBeNull();
    expect(screen.getByRole('button', { name: en.editOrder.cancel })).toBeTruthy();
    mockParams = { id: '7' };
    setOrdersService({ orderDetail: jest.fn().mockResolvedValue(detail({ kind: 'list', status: 'list_received' })) } as never);
    await render(<EditOrderScreen />);
    await waitFor(() => expect(screen.getByRole('button', { name: en.editOrder.cancel })).toBeTruthy());
    expect(screen.queryByRole('button', { name: en.editOrder.save })).toBeNull();
  });
  it('the bill shows what was really packed, without rounding noise', async () => {
    const item = { variant_id: 'v', name_ta: 'x', name_en: 'Dal', size: '1 kg', qty: 5, picked_qty: 3, line_status: 'ok', price: 1.1, mrp: 2, swap_name_ta: null, swap_name_en: null };
    await render(<BillView lang="en" detail={detail({ status: 'billed', bill_no: 'B1', final_total: 3.3 }, [item])} error={false} onRetry={jest.fn()} onRepeat={jest.fn()} onCall={jest.fn()} />);
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('3.3')).toBeTruthy();
  });
  it('a rider who logs in lands on the run, not on the shop', async () => {
    mockParams = { phone: '+919000000001' };
    setSession(null);
    setAuthService({ verifyCode: jest.fn(async () => { signIn('rider'); }), sendCode: jest.fn(), signOut: jest.fn() } as never);
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(en.auth.otp.codeLabel), '123456');
    await fireEvent.changeText(screen.getByLabelText(en.auth.otp.nameLabel), 'Ravi');
    await fireEvent.press(screen.getByRole('button', { name: en.auth.otp.confirm }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenLastCalledWith('/(rider)'));
  });
  it('the saved home feed of one customer is not shown to the next one on the same phone', async () => {
    const feed = (id: string) => [{ id, kind: 'buy_again', items: [] }];
    discovery({ homeFeed: jest.fn().mockResolvedValueOnce(feed('mine')).mockReturnValue(new Promise(() => undefined)) });
    const { result } = await renderHook(() => useHomeFeed());
    await waitFor(() => expect(result.current.data).toEqual(feed('mine')));
    await act(async () => signIn('customer', '+919000000002'));
    expect(result.current.data).toBeNull();
  });
  it('"Mark loaded" with no network says it did not work', async () => {
    const run = { orders: [{ order_id: 1, status: 'billed' }] };
    const { result } = await renderHook(() => useRiderRun({ api: { run: async () => run, markLoaded: async () => { throw new Error('net'); } }, cache: { get: async () => null, set: async () => undefined } } as never));
    await waitFor(() => expect(result.current.run).toBeTruthy());
    await act(async () => { await result.current.loadAll(); });
    expect(result.current.loadFailed).toBe(true);
  });
});

describe('istDate', () => {
  it('is the calendar date in India', () => {
    expect(istDate(new Date('2027-01-04T18:29:00Z'))).toBe('2027-01-04');
    expect(istDate(new Date('2027-01-04T18:31:00Z'))).toBe('2027-01-05');
  });
});
