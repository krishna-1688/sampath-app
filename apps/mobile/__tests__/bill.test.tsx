import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { BillView } from '../src/features/order/BillView';

jest.setTimeout(30000);
const en = t('en').billPage;
type O = OrderDetail['order'];
const order = (over: Partial<O> = {}): O => ({ id: 1042, kind: 'items', status: 'delivered', slot_day: '2027-01-04', slot_part: 'evening', total: 752, bill_no: 'SD-0418', missing_rule: 'call', created_at: '2027-01-04T05:00:00Z',
  rider_name: null, rider_phone: null, shop_phone: '+910000000000', est_total: 764, final_total: 752, fee: 0, paid_upi: 752, paid_cash: 0, pay_mode: 'upi', list_note: null,
  billed_at: '2027-01-04T08:35:00Z', packed_by: 'Selvi', customer_name: 'Lakshmi', village: 'Melur', rating: null, ...over });
const line = (name: string, over: Partial<OrderDetail['items'][number]> = {}): OrderDetail['items'][number] =>
  ({ variant_id: name, name_ta: name, name_en: name, size: '1 kg', qty: 2, picked_qty: 2, line_status: 'ok', price: 138, swap_name_ta: null, swap_name_en: null, ...over });
const detail = (o: Partial<O> = {}, items: OrderDetail['items'] = [line('Urad dal')]): OrderDetail => ({ order: order(o), items, events: [] });
const base = { lang: 'en' as const, detail: detail(), error: false, onRetry: jest.fn(), onRepeat: jest.fn(), onCall: jest.fn() };

describe('BillView (design 24)', () => {
  it('billed: shows the bill number, and "To pay" is the bill amount, not the sum of the lines', async () => {
    await render(<BillView {...base} detail={detail({ final_total: 752 }, [line('Urad dal', { price: 138, qty: 2 })])} />);
    expect(screen.getByText(en.title.replace('{no}', 'SD-0418'))).toBeTruthy();
    expect(screen.getAllByText('₹752').length).toBeGreaterThan(0); // not 276, the lines' sum
    expect(screen.queryByText('₹276')).toBeNull();
  });
  it('shows both amounts when the bill differs from the estimate', async () => {
    await render(<BillView {...base} />);
    expect(screen.getByText(`${en.estimateLabel} ₹764`)).toBeTruthy();
    expect(screen.getByText(`${en.billAmount} ₹752`)).toBeTruthy();
  });
  it('shows no estimate line when the amounts are equal', async () => {
    await render(<BillView {...base} detail={detail({ est_total: 752, final_total: 752 })} />);
    expect(screen.queryByText(new RegExp(en.estimateLabel))).toBeNull();
  });
  it('before billing: says estimate, shows no bill number and no bill amount', async () => {
    await render(<BillView {...base} detail={detail({ status: 'packed', bill_no: null, final_total: null, billed_at: null, paid_upi: 0 })} />);
    expect(screen.getByText(en.estimateBanner)).toBeTruthy();
    expect(screen.queryByText(/SD-0418/)).toBeNull();
    expect(screen.getByText(en.titleEstimate.replace('{n}', '1042'))).toBeTruthy();
    expect(screen.getByText(`${en.estimateLabel} ₹764`)).toBeTruthy();
  });
  it('missing lines are marked not available; swapped lines are labelled SWAPPED with the ordered price', async () => {
    const items = [line('Sugar', { line_status: 'missing', picked_qty: 0 }), line('Toor dal', { line_status: 'swapped', swap_name_en: 'Other brand', price: 168 })];
    await render(<BillView {...base} detail={detail({}, items)} />);
    expect(screen.getByLabelText(`Sugar, ${en.missing}`)).toBeTruthy();
    expect(screen.getByText(en.swapped)).toBeTruthy();
    expect(screen.getByText(en.swappedNote.replace('{name}', 'Other brand').replace('{price}', '₹168'))).toBeTruthy();
  });
  it('a list order shows only the bill number, amount and the shop note: no item lines', async () => {
    await render(<BillView {...base} detail={detail({ kind: 'list', list_note: 'Two items were out of stock' }, [line('Urad dal')])} />);
    expect(screen.getByText('Two items were out of stock')).toBeTruthy();
    expect(screen.queryByText(/Urad dal/)).toBeNull();
    expect(screen.getAllByText('₹752').length).toBeGreaterThan(0);
  });
  it('shows payment, rating, and the customer and packer', async () => {
    await render(<BillView {...base} detail={detail({ rating: { stars: 4, comment: 'On time' } })} />);
    expect(screen.getByText(en.paid.replace('{amount}', '₹752').replace('{mode}', en.upi))).toBeTruthy();
    expect(screen.getByText(en.ratingValue.replace('{n}', '4'))).toBeTruthy();
    expect(screen.getByText(/Selvi/)).toBeTruthy();
    expect(screen.getByText(/Lakshmi/)).toBeTruthy();
  });
  it('Repeat works, and Call the shop appears only with a shop number', async () => {
    const onRepeat = jest.fn(), onCall = jest.fn();
    const { rerender } = await render(<BillView {...base} onRepeat={onRepeat} onCall={onCall} />);
    await fireEvent.press(screen.getByRole('button', { name: en.repeat }));
    expect(onRepeat).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: en.callShop }));
    expect(onCall).toHaveBeenCalledWith('+910000000000');
    await rerender(<BillView {...base} detail={detail({ shop_phone: null })} />);
    expect(screen.queryByRole('button', { name: en.callShop })).toBeNull();
  });
  it('error state offers retry', async () => {
    await render(<BillView {...base} detail={null} error />);
    await fireEvent.press(screen.getByRole('button', { name: en.retry }));
    expect(base.onRetry).toHaveBeenCalled();
  });
});

// M14.7h (design 18): header with order and status, items total from the bill, savings, share.
describe('BillView matches design 18', () => {
  it('the header names the order and its status', async () => {
    await render(<BillView {...base} />);
    expect(screen.getByText(`${t('en').orderPage.title.replace('{n}', '1042')} · ${t('en').ordersPage.chip.delivered}`)).toBeTruthy();
  });
  it('items total is the bill amount without the delivery fee, never the sum of the lines', async () => {
    await render(<BillView {...base} detail={detail({ final_total: 762, fee: 10 })} />);
    expect(screen.getByText(en.itemsTotal)).toBeTruthy();
    expect(screen.getByText('₹752')).toBeTruthy();
  });
  it('shows what was saved against MRP', async () => {
    await render(<BillView {...base} detail={detail({}, [line('Urad dal', { mrp: 150 }), line('Salt', { qty: 1, price: 20, mrp: 25 })])} />);
    expect(screen.getByText(en.saved.replace('{amount}', '₹29'))).toBeTruthy();
  });
  it('Share sends the bill', async () => {
    const onShare = jest.fn();
    await render(<BillView {...base} onShare={onShare} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').product.share }));
    expect(onShare).toHaveBeenCalled();
  });
});
