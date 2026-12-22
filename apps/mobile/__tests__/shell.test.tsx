import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/ui/Screen';
import { setSession } from '../src/auth/session';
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
  setSession({ role: 'customer', blocked: false, expired: false }); // fee, minimum and free delivery are only known for a signed-in customer (OQ-28)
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

  // Krishna, 22 Dec 2026: the bar must say what is missing before an order is possible, then what is missing for free delivery.
  describe('below the minimum order', () => {
    const low = { ...quote, subtotal: 273, total: 283, delivery_fee: 10, min_order: 300, below_min: true, free_delivery_gap: 227 };
    const show = async (q: object) => {
      setDiscoveryService({ quote: jest.fn().mockResolvedValue(q) } as never);
      useCart.setState({ cart: [{ variantId: 'v1', productId: 'p1', qty: 2 }] });
      await render(<TabShell active="home" cartBar><Text>body</Text></TabShell>);
      await screen.findByText(/ · ₹/);
    };
    const ta = t('ta');
    it('says first how much more is needed to order, then the minimum and the free-delivery amount', async () => {
      await show(low);
      expect(screen.getByText(ta.cartPage.needMore.replace('{n}', '27'))).toBeTruthy();
      expect(screen.getByText(`${ta.shell.cart.minimum.replace('{amount}', '₹300')} · ${ta.shell.cart.freeNote.replace('{amount}', '₹227')}`)).toBeTruthy();
      expect(screen.queryByText(ta.shell.cart.moreForFree.replace('{amount}', '₹227'))).toBeNull();
    });
    it('shows the total of the items without the delivery fee, so that total + missing amount = minimum', async () => {
      await show(low);
      expect(screen.getByText(/ · ₹273$/)).toBeTruthy();
      expect(screen.queryByText(/₹283/)).toBeNull();
    });
    it('the strip fills towards the minimum, not towards free delivery', async () => {
      await show(low);
      expect(StyleSheet.flatten(screen.getByTestId('cartbar-progress').props.style).width).toBe('91%');
    });
    it('counts offers the way the server does: the minimum is checked after the discount', async () => {
      await show({ ...low, subtotal: 310, promo_discount: 37 });
      expect(screen.getByText(ta.cartPage.needMore.replace('{n}', '27'))).toBeTruthy();
    });
    it('reads the missing amount to a screen reader too', async () => {
      await show(low);
      expect(screen.getByTestId('cartbar').props.accessibilityHint).toContain('₹27');
    });
    it('goes back to the free-delivery line once the minimum is reached', async () => {
      await show({ ...low, below_min: false, subtotal: 310 });
      expect(screen.getByText(ta.shell.cart.moreForFree.replace('{amount}', '₹227'))).toBeTruthy();
      expect(screen.queryByText(/₹300/)).toBeNull();
    });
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
