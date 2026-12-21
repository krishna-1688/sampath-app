import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Quote } from '@sampath/api';
import CartScreen from '../app/cart';
import { setAddressService } from '../src/addressService';
import { setOrdersService } from '../src/ordersService';
import { setSession } from '../src/auth/session';
import { useCart } from '../src/stores/cart';

jest.setTimeout(30000);
const mockPush = jest.fn();
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a), replace: jest.fn(), back: jest.fn() } }));
const mockQ: Quote = { zone: 'A', lines: [{ variant_id: 'v1', product_id: 'p1', name_ta: 'x', name_en: 'Urad dal', size: '1 kg', qty: 2, asked_qty: 2, price: 138, mrp: 150, available: true, line_total: 276, issue: null }],
  subtotal: 276, mrp_total: 300, savings_vs_mrp: 24, promotions: [], promo_discount: 0, gifts: [], nudges: [], delivery_fee: 0, free_delivery_gap: 0, min_order: 0, below_min: false, total: 276 };
jest.mock('../src/features/cart/useQuote', () => ({ useQuote: () => ({ quote: mockQ, error: false, refresh: jest.fn() }) }));
jest.mock('../src/i18n', () => ({ ...jest.requireActual('../src/i18n'), useLang: () => 'en' }));

const placed = { order_id: 31, slot_day: '2027-01-04', slot_part: 'evening' as const, total: 276, fee: 0, moved_from: null, repeat: false };
const press = async () => { await fireEvent.press(screen.getByRole('button', { name: t('en').checkout })); };

beforeEach(() => {
  mockPush.mockClear();
  setSession({ role: 'customer', blocked: false, expired: false });
  useCart.getState().clear();
  useCart.getState().change({ variantId: 'v1', productId: 'p1' }, 2);
});
afterEach(() => { setAddressService(null); setOrdersService(null); setSession(null); });

describe('cart Place order wiring', () => {
  it('M14.7g: a slot picked in the sheet is kept only after the Deliver button, then sent with the order', async () => {
    const placeOrder = jest.fn().mockResolvedValue(placed);
    const slots = [{ day: '2027-01-04', part: 'evening', left: 6, full: false, closed: false, earliest: true },
      { day: '2027-01-05', part: 'morning', left: 5, full: false, closed: false, earliest: false }];
    setOrdersService({ placeOrder, availableSlots: jest.fn().mockResolvedValue(slots) } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a1' }]) } as never);
    await render(<CartScreen />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').cartPage.change }));
    await waitFor(() => expect(screen.getByText(t('en').slotSheet.heading)).toBeTruthy());
    const radios = screen.getAllByRole('radio').filter((r) => String(r.props.accessibilityLabel).includes(t('en').slotSheet.morning));
    await fireEvent.press(radios[0]!);
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(t('en').slotSheet.deliver.replace('{slot}', '')) }));
    await press();
    await waitFor(() => expect(placeOrder).toHaveBeenCalled());
    expect(placeOrder.mock.calls[0]![0]).toMatchObject({ slot: { day: '2027-01-05', part: 'morning' } });
  });
  it('M14.7g: choosing UPI under "Pay at the door" sends upi; the delivery address is shown', async () => {
    const placeOrder = jest.fn().mockResolvedValue(placed);
    setOrdersService({ placeOrder, availableSlots: jest.fn().mockResolvedValue([]) } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a-new', label: 'Home', village: 'Melur', landmark: 'Amman temple' }]) } as never);
    await render(<CartScreen />);
    await waitFor(() => expect(screen.getByText('Amman temple, Melur')).toBeTruthy());
    await fireEvent.press(screen.getByRole('radio', { name: t('en').cartPage.payUpi }));
    await press();
    await waitFor(() => expect(placeOrder).toHaveBeenCalled());
    expect(placeOrder.mock.calls[0]![0]).toMatchObject({ payMode: 'upi' });
  });
  it('with a saved address it places the order on the newest address and shows the placed screen', async () => {
    const placeOrder = jest.fn().mockResolvedValue(placed);
    setOrdersService({ placeOrder, availableSlots: jest.fn().mockResolvedValue([]) } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a-new' }, { id: 'a-old' }]) } as never);
    await render(<CartScreen />);
    await press();
    await waitFor(() => expect(screen.getByText(t('en').placed.title)).toBeTruthy());
    expect(placeOrder.mock.calls[0]![0]).toMatchObject({ addressId: 'a-new', payMode: 'cash', missingRule: 'call' });
    expect(useCart.getState().cart).toHaveLength(0);
  });
  it('M6.5: with a default address chosen in Account, the order goes there, not to the newest', async () => {
    const placeOrder = jest.fn().mockResolvedValue(placed);
    setOrdersService({ placeOrder, availableSlots: jest.fn().mockResolvedValue([]) } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a-new', is_default: false }, { id: 'a-parents', is_default: true }]) } as never);
    await render(<CartScreen />);
    await press();
    await waitFor(() => expect(placeOrder).toHaveBeenCalled());
    expect(placeOrder.mock.calls[0]![0]).toMatchObject({ addressId: 'a-parents' });
  });
  it('with no saved address it sends the customer to pin their house and places nothing', async () => {
    const placeOrder = jest.fn();
    setOrdersService({ placeOrder, availableSlots: jest.fn() } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([]) } as never);
    await render(<CartScreen />);
    await press();
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/address/pin'));
    expect(placeOrder).not.toHaveBeenCalled();
  });
  it('a refused order shows the reason and keeps the cart', async () => {
    const { RpcError } = jest.requireActual('@sampath/api');
    setOrdersService({ placeOrder: jest.fn().mockRejectedValue(new RpcError('place_order', 'below_min')), availableSlots: jest.fn() } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a1' }]) } as never);
    await render(<CartScreen />);
    await press();
    await waitFor(() => expect(screen.getByText(t('en').placed.errBelowMin)).toBeTruthy());
    expect(useCart.getState().cart).toHaveLength(1);
  });
  it('a slot moved by the server is shown before the placed screen', async () => {
    setOrdersService({ placeOrder: jest.fn().mockResolvedValue({ ...placed, moved_from: { day: '2027-01-04', part: 'evening' }, slot_day: '2027-01-05', slot_part: 'morning' }), availableSlots: jest.fn() } as never);
    setAddressService({ mine: jest.fn().mockResolvedValue([{ id: 'a1' }]) } as never);
    await render(<CartScreen />);
    await press();
    await waitFor(() => expect(screen.getByText(t('en').placed.movedBody)).toBeTruthy());
    expect(screen.queryByText(t('en').placed.title)).toBeNull();
    await act(async () => { await fireEvent.press(screen.getByRole('button', { name: t('en').placed.ok })); });
    expect(screen.getByText(t('en').placed.title)).toBeTruthy();
  });
});

describe('cart shows what Order again skipped', () => {
  it('lists skipped items by name and offers OK', async () => {
    const { useRepeatNotice } = require('../src/stores/repeat');
    useRepeatNotice.getState().set({ added: 2, skipped: [{ variantId: 'x', name_ta: 'உப்பு', name_en: 'Salt' }], capped: [] });
    await render(<CartScreen />);
    expect(screen.getByText(t('en').repeatNotice.added.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText(/Salt/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('en').repeatNotice.ok }));
    await waitFor(() => expect(useRepeatNotice.getState().notice).toBeNull());
  });
});
