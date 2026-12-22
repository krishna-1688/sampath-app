import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Quote, QuoteLine } from '@sampath/api';
import { CartView } from '../src/features/cart/CartView';

jest.mock('expo-image', () => ({ Image: 'Image' }));
const all = t('en');
const en = all.cartPage;
const ln = (v: string, name: string, price: number, qty = 1, over: Partial<QuoteLine> = {}): QuoteLine => ({
  variant_id: v, product_id: `p${v}`, name_ta: `${name}-ta`, name_en: name, size: '1 kg', qty, asked_qty: qty, price, mrp: price, available: true, line_total: price * qty, issue: null, ...over,
});
const quote = (over: Partial<Quote> = {}): Quote => ({
  zone: 'A', lines: [ln('a', 'Toor dal', 168, 1, { mrp: 180 })], subtotal: 168, mrp_total: 180, savings_vs_mrp: 12, promotions: [], promo_discount: 0, gifts: [], nudges: [],
  delivery_fee: 0, free_delivery_gap: 0, min_order: 0, below_min: false, total: 168, ...over,
});
const noop = () => {};
const base = { quote: quote(), lang: 'en' as const, signedIn: true, error: false, arrives: 'Today, 4 – 7 PM', missing: 'call' as const, note: '', suggestions: [], qtyOf: () => 0,
  onMissing: noop, onNote: noop, onChange: noop, onRemove: noop, onAdd: noop, onPlace: noop, onLogin: noop, onRetry: noop, onChangeSlot: noop, onAddMore: noop, onAddList: noop, onBrowse: noop, onOpenProduct: noop, onOpenSizes: noop, onNotify: noop,
  cutoff: '1 PM', payMode: 'upi' as const, onPayMode: noop, address: { label: 'Home', line: 'Near Amman temple, Melur' }, onChangeAddress: noop, onBack: noop };

// M14.7g (design 14): the full cart.
describe('Cart (design 14)', () => {
  it('has a back button and the item count with savings under the title', async () => {
    const onBack = jest.fn();
    await render(<CartView {...base} onBack={onBack} />);
    await fireEvent.press(screen.getByRole('button', { name: all.shell.back }));
    expect(onBack).toHaveBeenCalled();
    expect(screen.getByText(`${en.items.replace('{n}', '1')} · ${en.save.replace('{n}', '12')}`)).toBeTruthy();
  });
  it('the slot card says until when to order', async () => {
    await render(<CartView {...base} />);
    expect(screen.getByText(en.keepSlot.replace('{time}', '1 PM'))).toBeTruthy();
  });
  it('free delivery unlocked has its own line; a gap shows how much more', async () => {
    const r = await render(<CartView {...base} />);
    expect(screen.getByText(en.freeUnlocked)).toBeTruthy();
    await r.rerender(<CartView {...base} quote={quote({ free_delivery_gap: 12, delivery_fee: 10 })} />);
    expect(screen.getByText(all.shell.cart.moreForFree.replace('{amount}', '₹12'))).toBeTruthy();
  });
  it('each line shows the other-language name with the size, and the MRP when it is higher', async () => {
    await render(<CartView {...base} />);
    expect(screen.getByText('Toor dal-ta · 1 kg')).toBeTruthy();
    expect(screen.getAllByText('₹180').length).toBeGreaterThan(0);
  });
  it('pay at the door: UPI or cash', async () => {
    const onPayMode = jest.fn();
    await render(<CartView {...base} onPayMode={onPayMode} />);
    expect(screen.getByRole('radio', { name: en.payUpi }).props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: en.payCash }));
    expect(onPayMode).toHaveBeenCalledWith('cash');
  });
  it('names the saved address in the customer\'s language', async () => {
    await render(<CartView {...base} lang="ta" address={{ label: 'home', line: 'Near Amman temple, Melur' }} />);
    expect(screen.queryByText(/home/)).toBeNull();
    expect(screen.getByText(t('ta').cartPage.deliverTo.replace('{label}', t('ta').addrDetails.home))).toBeTruthy();
  });
  it('shows where it is delivered, with Change', async () => {
    const onChangeAddress = jest.fn();
    await render(<CartView {...base} onChangeAddress={onChangeAddress} />);
    expect(screen.getByText(en.deliverTo.replace('{label}', 'Home'))).toBeTruthy();
    expect(screen.getByText('Near Amman temple, Melur')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: `${en.change} ${en.deliverTo.replace('{label}', 'Home')}` }));
    expect(onChangeAddress).toHaveBeenCalled();
  });
  it('says what is saved on this order and that it can be changed until picking', async () => {
    await render(<CartView {...base} />);
    expect(screen.getByText(en.savedOnOrder.replace('{n}', '₹12'))).toBeTruthy();
    expect(screen.getByText(en.changeUntil)).toBeTruthy();
  });
  it('the bottom bar carries the total and how it is paid', async () => {
    await render(<CartView {...base} />);
    expect(screen.getByText(`${en.payAtDoorShort} · ${en.payUpi}`)).toBeTruthy();
  });
});

// M14.7g (design 14b): the empty cart.
describe('Empty cart (design 14b)', () => {
  const item = { id: 'p9', name_ta: 'துவரம் பருப்பு', name_en: 'Toor dal', brand: null, category_id: 1, image: null, available: true,
    variants: [{ id: 'v9', size: '1 kg', price: 168, mrp: 168, available: true, max_qty: 5, off_pct: 0 }] };
  const empty = { ...base, quote: null, empty: true, emptyNote: { before: 'Order by ', time: '1 PM', after: ' and it reaches you today between 4 and 7 PM.' } };
  it('shows the title in both languages and when it would arrive', async () => {
    await render(<CartView {...empty} />);
    expect(screen.getByText(en.emptyTitle)).toBeTruthy();
    expect(screen.getByText(t('ta').cartPage.emptyTitle)).toBeTruthy();
    expect(screen.getByText('1 PM')).toBeTruthy();
  });
  it('offers sending a photo of the list', async () => {
    const onAddList = jest.fn();
    await render(<CartView {...empty} onAddList={onAddList} />);
    await fireEvent.press(screen.getByRole('button', { name: en.sendPhoto }));
    expect(onAddList).toHaveBeenCalled();
  });
  it('signed in: last order items with ADD and Repeat all', async () => {
    const onAdd = jest.fn();
    const onRepeatAll = jest.fn();
    await render(<CartView {...empty} lastOrder={[item]} onAdd={onAdd} onRepeatAll={onRepeatAll} />);
    expect(screen.getByText(all.searchPage.lastOrder)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.repeatAll }));
    expect(onRepeatAll).toHaveBeenCalled();
  });
  it('without a last order there is no rail', async () => {
    await render(<CartView {...empty} lastOrder={[]} />);
    expect(screen.queryByText(all.searchPage.lastOrder)).toBeNull();
  });
});
