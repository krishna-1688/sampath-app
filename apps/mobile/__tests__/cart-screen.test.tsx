import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Quote, QuoteLine } from '@sampath/api';
import { CartView } from '../src/features/cart/CartView';

jest.mock('expo-image', () => ({ Image: 'Image' }));
const en = t('en').cartPage;
const ln = (v: string, name: string, price: number, qty = 1, over: Partial<QuoteLine> = {}): QuoteLine => ({
  variant_id: v, product_id: `p${v}`, name_ta: name, name_en: name, size: '1 kg', qty, asked_qty: qty, price, mrp: price, available: true, line_total: price * qty, issue: null, ...over,
});
const quote = (over: Partial<Quote> = {}): Quote => ({
  zone: 'A', lines: [ln('a', 'Urad dal', 138, 2)], subtotal: 276, mrp_total: 300, savings_vs_mrp: 24, promotions: [], promo_discount: 0, gifts: [], nudges: [],
  delivery_fee: 0, free_delivery_gap: 0, min_order: 0, below_min: false, total: 276, ...over,
});
const noop = () => {};
const base = { quote: quote(), lang: 'en' as const, signedIn: true, error: false, arrives: 'Today, 4 – 7 PM', missing: 'call' as const, note: '', suggestions: [], qtyOf: () => 0,
  onMissing: noop, onNote: noop, onChange: noop, onRemove: noop, onAdd: noop, onPlace: noop, onLogin: noop, onRetry: noop, onChangeSlot: noop, onAddMore: noop, onAddList: noop, onBrowse: noop, onOpenProduct: noop, onOpenSizes: noop, onNotify: noop };

describe('CartView', () => {
  it('empty cart shows design 14b with a way back to browsing', async () => {
    const onBrowse = jest.fn();
    await render(<CartView {...base} quote={null} empty onBrowse={onBrowse} />);
    expect(screen.getByText(en.emptyTitle)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.browse }));
    expect(onBrowse).toHaveBeenCalled();
  });
  it('shows the slot line, server prices, bill and the estimate note', async () => {
    await render(<CartView {...base} />);
    expect(screen.getByText(/Today, 4 – 7 PM/)).toBeTruthy();
    expect(screen.getAllByText('₹276').length).toBeGreaterThan(0);
    expect(screen.getByText(en.estimate)).toBeTruthy();
    expect(screen.getByText(en.toPay)).toBeTruthy();
  });
  it('free-delivery line uses free_delivery_gap', async () => {
    await render(<CartView {...base} quote={quote({ free_delivery_gap: 224, delivery_fee: 10 })} />);
    expect(screen.getByText(t('en').shell.cart.moreForFree.replace('{amount}', '₹224'))).toBeTruthy(); // the card; the bottom bar has its own line
  });
  it('signed out: the button reads "Log in to place order" and opens login', async () => {
    const onLogin = jest.fn();
    const onPlace = jest.fn();
    await render(<CartView {...base} signedIn={false} onLogin={onLogin} onPlace={onPlace} />);
    await fireEvent.press(screen.getByRole('button', { name: en.loginToOrder }));
    expect(onLogin).toHaveBeenCalled();
    expect(onPlace).not.toHaveBeenCalled();
  });
  it('no zone yet: fee line says "after you set your location"', async () => {
    await render(<CartView {...base} quote={quote({ zone: '' })} signedIn={false} />);
    expect(screen.getByText(en.afterLocation)).toBeTruthy();
  });
  it('missing-item choice is required before Place order', async () => {
    await render(<CartView {...base} missing={null} />);
    expect(screen.getByRole('button', { name: t('en').checkout }).props.accessibilityState.disabled).toBe(true);
  });
  it('below the zone minimum disables Place order and shows the amount to add', async () => {
    await render(<CartView {...base} quote={quote({ below_min: true, min_order: 300 })} />);
    expect(screen.getByRole('button', { name: en.needMore.replace('{n}', '24') }).props.accessibilityState.disabled).toBe(true);
  });
  it('below the minimum, the bar at the bottom also names the minimum and the amount for free delivery', async () => {
    await render(<CartView {...base} quote={quote({ below_min: true, min_order: 300, free_delivery_gap: 224 })} />);
    const bar = t('en').shell.cart;
    expect(screen.getByText(`${bar.minimum.replace('{amount}', '₹300')} · ${bar.freeNote.replace('{amount}', '₹224')}`)).toBeTruthy();
  });
  it('the amount to add is worked out after offers, like the server does', async () => {
    await render(<CartView {...base} quote={quote({ below_min: true, min_order: 300, promo_discount: 10 })} />);
    expect(screen.getByRole('button', { name: en.needMore.replace('{n}', '34') })).toBeTruthy();
  });
  it('above the minimum, the bottom still says what is missing for free delivery', async () => {
    await render(<CartView {...base} quote={quote({ min_order: 200, free_delivery_gap: 98 })} />);
    expect(screen.getByText(t('en').shell.cart.freeNote.replace('{amount}', '₹98'))).toBeTruthy();
    expect(screen.queryByText(/Minimum order/)).toBeNull();
  });
  it('Place order works when everything is fine', async () => {
    const onPlace = jest.fn();
    await render(<CartView {...base} onPlace={onPlace} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').checkout }));
    expect(onPlace).toHaveBeenCalled();
  });
  it('unavailable lines are greyed and labelled, and block Place order', async () => {
    const q = quote({ lines: [ln('a', 'Urad dal', 138, 0, { available: false, issue: 'unavailable', asked_qty: 1 })] });
    await render(<CartView {...base} quote={q} />);
    expect(screen.getByText(en.unavailable)).toBeTruthy();
    expect(screen.getByRole('button', { name: t('en').checkout }).props.accessibilityState.disabled).toBe(true);
  });
  it('a quote error shows retry and keeps the screen', async () => {
    const onRetry = jest.fn();
    await render(<CartView {...base} quote={null} error onRetry={onRetry} />);
    await fireEvent.press(screen.getByRole('button', { name: en.retry }));
    expect(onRetry).toHaveBeenCalled();
  });
  it('picking a missing-item option reports it', async () => {
    const onMissing = jest.fn();
    await render(<CartView {...base} onMissing={onMissing} />);
    await fireEvent.press(screen.getByRole('radio', { name: en.missReplace }));
    expect(onMissing).toHaveBeenCalledWith('replace');
  });
});
