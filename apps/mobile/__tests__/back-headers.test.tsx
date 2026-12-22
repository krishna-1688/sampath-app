import type { ReactElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { CategoriesView } from '../src/features/categories/CategoriesView';
import { OrdersView } from '../src/features/orders/OrdersView';
import { AccountView } from '../src/features/account/AccountView';
import { AddressesView } from '../src/features/address/AddressesView';
import { OrderStatusView } from '../src/features/order/OrderStatusView';
import { BillView } from '../src/features/order/BillView';
import { EditOrderView } from '../src/features/order/EditOrderView';
import { MonthlyListView } from '../src/features/lists/MonthlyListView';
import { SummaryView } from '../src/features/rider/SummaryView';
import { StopView } from '../src/features/rider/StopView';
import { summarizeRun } from '@sampath/shared';
import SearchResults from '../app/search-results';
import ProductScreen from '../app/product/[id]';
import EditOrderScreen from '../app/order/[id]/edit';
import LanguageScreen from '../app/(auth)/language';
import { setLang, resetLangForTests } from '../src/i18n';
import { setDiscoveryService } from '../src/discoveryService';
import { setOrdersService } from '../src/ordersService';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const mockBack = jest.fn();
const mockPush = jest.fn();
let mockCanGoBack = true;
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), replace: jest.fn(), navigate: jest.fn(), back: () => mockBack(), canGoBack: () => mockCanGoBack },
  useLocalSearchParams: () => ({ id: '12', q: 'rice' }),
}));

const no = () => {};
const s = t('en');
const views: [string, (onBack: () => void) => ReactElement][] = [
  ['All categories', (b) => <CategoriesView lang="en" categories={[]} offline={false} onOpen={no} onSearch={no} onBack={b} />],
  ['My orders', (b) => <OrdersView lang="en" tab="items" rows={[]} loading={false} error={false} hasMore={false} onTab={no} onLoadMore={no} onRetry={no} onOpen={no} onRepeat={no} onBill={no} onBack={b} />],
  ['Account, signed out', (b) => <AccountView lang="en" account={null} addresses={[]} now={new Date()} onEdit={no} onMonthly={no} onAddresses={no} onAddAddress={no} onLanguage={no} onCall={no} onSignOut={no} onSignIn={no} onBack={b} />],
  ['My addresses', (b) => <AddressesView lang="en" villages={[]} mainPhone="" addresses={[]} loading={false} error={null} busy={false} onMakeDefault={no} onDelete={no} onSave={no} onAdd={no} onRetry={no} onBack={b} />],
  ['Order while loading', (b) => <OrderStatusView lang="en" detail={null} error={false} today="2027-01-04" onRetry={no} onCall={no} onEdit={no} onBack={b} />],
  ['Order that failed to load', (b) => <OrderStatusView lang="en" detail={null} error today="2027-01-04" onRetry={no} onCall={no} onEdit={no} onBack={b} />],
  ['Bill while loading', (b) => <BillView lang="en" detail={null} error={false} onRetry={no} onRepeat={no} onCall={no} onBack={b} />],
  ['Change order', (b) => <EditOrderView lang="en" orderId={12} lines={[]} state="idle" errorCode={null} dirty={false} onQty={no} onRemove={no} onSave={no} onCancel={no} onShopCall={no} onBack={b} />],
  ['Monthly list', (b) => <MonthlyListView lang="en" lists={[]} busy={null} error={null} sentOrderId={null} onSend={no} onRemove={no} onDay={no} onViewOrder={no} onBack={b} />],
];

// Krishna, 22 Dec: "some pages doesn't have a back header".
describe('every page has a back button', () => {
  beforeEach(() => { mockBack.mockClear(); mockPush.mockClear(); mockCanGoBack = true; resetLangForTests(); });
  it.each(views)('%s', async (_name, make) => {
    const onBack = jest.fn();
    await render(make(onBack));
    await fireEvent.press(screen.getByRole('button', { name: s.shell.back }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
  it('the rider summary goes back to the run', async () => {
    const onBack = jest.fn();
    await render(<SummaryView lang="en" dateLabel="" summary={summarizeRun([])} handedOver={false} onHandOver={no} onBack={onBack} onDone={no} />);
    await fireEvent.press(screen.getByTestId('header-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
  it('a rider stop that did not load', async () => {
    const onBack = jest.fn();
    await render(<StopView lang="en" stop={null} reason={null} sending={false} sendError={false} outcome={null} loadError onBack={onBack} onNavigate={() => {}} onOpenUrl={no} onReason={no} onConfirmFail={no} onHandedOver={no} onDone={no} />);
    await fireEvent.press(screen.getByTestId('header-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
  // These three showed an empty white page until the answer came.
  it.each([['search results', SearchResults], ['product', ProductScreen], ['change order', EditOrderScreen]])('%s while loading: header and skeleton, not a blank page', async (_n, Route) => {
    setDiscoveryService({ search: () => new Promise(no), product: () => new Promise(no), similar: () => new Promise(no), logView: () => Promise.resolve(), homeFeed: () => new Promise(no), quote: () => new Promise(no) } as never);
    setOrdersService({ orderDetail: () => new Promise(no) } as never); // still loading; no service at all counts as failed
    await render(<Route />);
    expect(screen.getAllByTestId('skeleton-row').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('header-back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('language page', () => {
  beforeEach(() => { mockBack.mockClear(); mockPush.mockClear(); resetLangForTests(); });
  it('first start: no back button, Continue goes on to login', async () => {
    mockCanGoBack = false;
    await render(<LanguageScreen />);
    expect(screen.queryByTestId('header-back')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('ta').language.continue }));
    await screen.findByText(t('ta').language.title);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
  // Bug: opened from Account, Continue sent a signed-in customer to the login page.
  it('from Account: a back button, and Continue returns there', async () => {
    mockCanGoBack = true;
    await setLang('en');
    await render(<LanguageScreen />);
    expect(screen.getByTestId('header-back')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.language.continue }));
    await screen.findByText(s.language.title);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });
});
