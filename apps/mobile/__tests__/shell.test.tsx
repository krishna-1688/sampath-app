import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/ui/Screen';
import { ShellCartBar, TabShell } from '../src/ui/TabShell';
import { useCart } from '../src/stores/cart';
import { setDiscoveryService } from '../src/discoveryService';
import { t } from '@sampath/shared';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => {
  const real = jest.requireActual('react-native-safe-area-context/jest/mock');
  return { ...real.default, useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }) };
});
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn() } }));

const quote = {
  zone: 'A', lines: [], subtotal: 488, mrp_total: 520, savings_vs_mrp: 32, promotions: [], promo_discount: 0, gifts: [], nudges: [],
  delivery_fee: 0, free_delivery_gap: 12, min_order: 0, below_min: false, total: 488,
};

beforeEach(() => {
  jest.clearAllMocks();
  useCart.setState({ cart: [] });
  setDiscoveryService({ quote: jest.fn().mockResolvedValue(quote) } as never);
});

// M14.7a (D-024): every screen keeps its content below the phone's status bar (the designs never draw under it).
describe('Screen', () => {
  it('pads the top by the status bar height and paints that strip in the given colour', async () => {
    await render(<Screen testID="scr" top="#0A5C33"><Text>hi</Text></Screen>);
    const style = [screen.getByTestId('scr').props.style].flat(3).reduce((a, s) => ({ ...a, ...(s ?? {}) }), {});
    expect(style.paddingTop).toBe(24);
    expect(style.backgroundColor).toBe('#0A5C33');
    expect(screen.getByText('hi')).toBeTruthy();
  });
});

// Designs 7, 8, 23, 25: the bottom bar is on the four main screens; the cart bar floats above it while the cart has items.
describe('TabShell', () => {
  it('shows the bottom bar with the active tab marked', async () => {
    await render(<TabShell active="categories"><Text>body</Text></TabShell>);
    expect(screen.getByTestId('tab-categories').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('tab-home').props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByText('body')).toBeTruthy();
  });

  it('goes to each main screen from the bottom bar', async () => {
    await render(<TabShell active="home"><Text>body</Text></TabShell>);
    await fireEvent.press(screen.getByTestId('tab-categories'));
    await fireEvent.press(screen.getByTestId('tab-orders'));
    await fireEvent.press(screen.getByTestId('tab-account'));
    expect((router.navigate as jest.Mock).mock.calls.map((c) => c[0])).toEqual(['/categories', '/orders', '/account']);
  });

  it('does not navigate when the tab already open is pressed', async () => {
    await render(<TabShell active="home"><Text>body</Text></TabShell>);
    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('hides the cart bar while the cart is empty', async () => {
    await render(<TabShell active="home" cartBar><Text>body</Text></TabShell>);
    expect(screen.queryByTestId('cartbar')).toBeNull();
  });

  it('shows the cart bar with the quoted total and the free-delivery gap once something is in the cart', async () => {
    useCart.setState({ cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }] });
    await render(<TabShell active="home" cartBar><Text>body</Text></TabShell>);
    expect(await screen.findByText(/₹488/)).toBeTruthy();
    expect(screen.getByText(/₹12/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cartbar'));
    expect(router.push).toHaveBeenCalledWith('/cart');
  });

  // Bug (M14.7 emulator pass): before the quote arrives, or with no delivery zone yet, the bar said "₹0" and "free delivery".
  it('shows no ₹0 total while the quote is not there', async () => {
    setDiscoveryService({ quote: jest.fn().mockRejectedValue(new Error('offline')) } as never);
    useCart.setState({ cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }] });
    await render(<TabShell active="home" cartBar><Text>body</Text></TabShell>);
    expect(await screen.findByTestId('cartbar')).toBeTruthy();
    expect(screen.queryByText(/₹0/)).toBeNull();
    expect(screen.queryByText(t('ta').shell.cart.free)).toBeNull();
  });
  it('does not promise free delivery before the address (zone) is known', async () => {
    setDiscoveryService({ quote: jest.fn().mockResolvedValue({ ...quote, zone: null, free_delivery_gap: 0 }) } as never);
    useCart.setState({ cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }] });
    await render(<TabShell active="home" cartBar><Text>body</Text></TabShell>);
    expect(await screen.findByText(/₹488/)).toBeTruthy();
    expect(screen.queryByText(t('ta').shell.cart.free)).toBeNull();
  });

  // M14.7d (design 9): the listing has the cart bar without the bottom bar.
  it('the cart bar can stand alone (listing screens)', async () => {
    useCart.setState({ cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }] });
    await render(<ShellCartBar />);
    expect(await screen.findByText(/₹488/)).toBeTruthy();
    expect(screen.queryByTestId('tab-label-home')).toBeNull();
  });

  it('uses Tamil labels by default', async () => {
    await render(<TabShell active="home"><Text>body</Text></TabShell>);
    expect(screen.getByTestId('tab-label-home').props.children).toBe('முகப்பு');
  });
});
