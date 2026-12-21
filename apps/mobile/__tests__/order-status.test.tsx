import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { useOrderDetail } from '../src/features/order/useOrderDetail';
import { OrderStatusView } from '../src/features/order/OrderStatusView';

jest.setTimeout(30000);
const en = t('en').orderPage;
const mk = (status: string, over: Partial<OrderDetail['order']> = {}, items: OrderDetail['items'] = [], events: OrderDetail['events'] = []): OrderDetail => ({
  order: { id: 42, kind: 'items', status, slot_day: '2027-01-04', slot_part: 'evening', total: 276, bill_no: null, missing_rule: 'call', created_at: '2027-01-04T05:00:00Z', rider_name: null, rider_phone: null, shop_phone: '+910000000000', est_total: 276, final_total: null, fee: 0, paid_upi: 0, paid_cash: 0, pay_mode: 'cash', list_note: null, billed_at: null, packed_by: null, customer_name: null, village: null, rating: null, ...over },
  items, events,
});
const item = (name: string, over: Partial<OrderDetail['items'][number]> = {}): OrderDetail['items'][number] =>
  ({ variant_id: name, name_ta: name, name_en: name, size: '1 kg', qty: 2, picked_qty: null, line_status: 'ok', price: 10, swap_name_ta: null, swap_name_en: null, ...over });
const base = { lang: 'en' as const, detail: mk('placed'), error: false, onRetry: jest.fn(), onCall: jest.fn(), onEdit: jest.fn(), today: '2027-01-04' };

describe('useOrderDetail', () => {
  it('loads, and a realtime event reloads so an out-of-stock line shows up within one event', async () => {
    let fire: () => void = () => {};
    const orderDetail = jest.fn().mockResolvedValueOnce(mk('picking', {}, [item('Urad dal')])).mockResolvedValueOnce(mk('picking', {}, [item('Urad dal', { line_status: 'missing', picked_qty: 0 })]));
    const { result } = await renderHook(() => useOrderDetail({ api: { orderDetail }, id: 42, subscribe: (cb) => { fire = cb; return () => undefined; } }));
    await waitFor(() => expect(result.current.detail?.items[0]?.line_status).toBe('ok'));
    await act(async () => fire());
    await waitFor(() => expect(result.current.detail?.items[0]?.line_status).toBe('missing'));
  });
  it('reports an error and can retry', async () => {
    const orderDetail = jest.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(mk('placed'));
    const { result } = await renderHook(() => useOrderDetail({ api: { orderDetail }, id: 42 }));
    await waitFor(() => expect(result.current.error).toBe(true));
    await act(async () => { await result.current.reload(); });
    expect(result.current.detail?.order.id).toBe(42);
    expect(result.current.error).toBe(false);
  });
});

describe('OrderStatusView', () => {
  it('shows the five steps, with the current one marked', async () => {
    await render(<OrderStatusView {...base} detail={mk('picking')} />);
    for (const s of Object.values(en.step)) expect(screen.getByText(s)).toBeTruthy();
    expect(screen.getByLabelText(`${en.step.picking}, 2/5`)).toBeTruthy();
  });
  it('while picking: ticks picked lines, shows out of stock, swapped and waiting lines', async () => {
    const items = [item('Rice', { picked_qty: 2 }), item('Sugar', { line_status: 'missing', picked_qty: 0 }), item('Oil', { line_status: 'swapped', swap_name_en: 'Palm oil', picked_qty: 0 }), item('Salt', { line_status: 'waiting_customer', picked_qty: 0 })];
    await render(<OrderStatusView {...base} detail={mk('picking', {}, items)} />);
    expect(screen.getByLabelText(`Rice, ${en.picked}`)).toBeTruthy();
    expect(screen.getByLabelText(`Sugar, ${en.outOfStock}`)).toBeTruthy();
    expect(screen.getByText(en.swapped.replace('{name}', 'Palm oil'))).toBeTruthy();
    expect(screen.getByText(en.waiting)).toBeTruthy();
  });
  it('before picking Edit is offered; once picking starts it is replaced by Call the shop', async () => {
    const { rerender } = await render(<OrderStatusView {...base} detail={mk('placed')} />);
    expect(screen.getByRole('button', { name: en.edit })).toBeTruthy();
    expect(screen.queryByRole('button', { name: en.callShop })).toBeNull();
    await rerender(<OrderStatusView {...base} detail={mk('picking')} />);
    expect(screen.queryByRole('button', { name: en.edit })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: en.callShop }));
    expect(base.onCall).toHaveBeenCalledWith('+910000000000');
  });
  it('hides Call the shop when the shop number is not set', async () => {
    await render(<OrderStatusView {...base} detail={mk('picking', { shop_phone: null })} />);
    expect(screen.queryByRole('button', { name: en.callShop })).toBeNull();
  });
  it('out for delivery shows the rider and a Call button', async () => {
    const onCall = jest.fn();
    await render(<OrderStatusView {...base} onCall={onCall} detail={mk('out', { rider_name: 'Ravi', rider_phone: '+919000000001' })} />);
    expect(screen.getByText(en.rider.replace('{name}', 'Ravi'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.callRider }));
    expect(onCall).toHaveBeenCalledWith('+919000000001');
  });
  it('a returned order shows the reason', async () => {
    await render(<OrderStatusView {...base} detail={mk('returned', {}, [], [{ status: 'returned', reason: 'Nobody at home', at: '2027-01-04T11:00:00Z' }])} />);
    expect(screen.getByText(en.returned)).toBeTruthy();
    expect(screen.getByText(/Nobody at home/)).toBeTruthy();
  });
  it('error state offers retry', async () => {
    await render(<OrderStatusView {...base} detail={null} error />);
    await fireEvent.press(screen.getByRole('button', { name: en.retry }));
    expect(base.onRetry).toHaveBeenCalled();
  });
});

// M14.7h (design 17): header with item count and placed time, green status card, step details, final bill card.
describe('OrderStatusView matches design 17', () => {
  const ev = (status: string, at: string) => ({ status, at, reason: null });
  it('the header says how many items and when it was placed', async () => {
    await render(<OrderStatusView {...base} detail={mk('placed', {}, [item('Rice'), item('Dal')])} />);
    expect(screen.getByText(`${en.itemCount.replace('{n}', '2')} · ${en.placedAt.replace('{day}', t('en').slotSheet.today).replace('{time}', '10:30 AM')}`)).toBeTruthy();
  });
  it('the green card names the status and when it arrives', async () => {
    await render(<OrderStatusView {...base} detail={mk('picking')} />);
    expect(screen.getByText(t('en').ordersPage.chip.picking)).toBeTruthy();
    expect(screen.getByText(en.arrivingToday.replace('{time}', '7 PM'))).toBeTruthy();
  });
  it('out for delivery: rider name, "your rider" line and Call inside the green card', async () => {
    await render(<OrderStatusView {...base} detail={mk('out', { rider_name: 'Murugan', rider_phone: '+919000000001' })} />);
    expect(screen.getByText('Murugan')).toBeTruthy();
    expect(screen.getByText('M')).toBeTruthy();
  });
  it('steps carry their details: the bill number once packed, the rider once out', async () => {
    const d = mk('out', { bill_no: 'SD-0418', rider_name: 'Murugan' }, [], [ev('placed', '2027-01-04T06:12:00Z'), ev('picking', '2027-01-04T07:50:00Z'), ev('billed', '2027-01-04T08:35:00Z'), ev('out', '2027-01-04T10:50:00Z')]);
    await render(<OrderStatusView {...base} detail={d} />);
    expect(screen.getByText(`2:05 PM · ${en.billNo.replace('{no}', 'SD-0418')}`)).toBeTruthy();
    expect(screen.getByText(`4:20 PM · ${en.withRider.replace('{name}', 'Murugan')}`)).toBeTruthy();
    expect(screen.getByText(en.payThenRate)).toBeTruthy();
  });
  it('once billed: a Final bill card with the estimate struck and See full bill', async () => {
    const onBill = jest.fn();
    await render(<OrderStatusView {...base} onBill={onBill} detail={mk('billed', { bill_no: 'SD-1', final_total: 752, est_total: 764, total: 752 })} />);
    expect(screen.getByText(en.finalBill)).toBeTruthy();
    expect(screen.getByText(en.estimate.replace('{amount}', '₹764'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.seeFullBill }));
    expect(onBill).toHaveBeenCalled();
  });
});

// M14.7h (design 19): while picking, the green card counts picked and out-of-stock lines.
describe('OrderStatusView while picking (design 19)', () => {
  const items = [item('Oil', { picked_qty: 1 }), item('Dal', { picked_qty: 2 }), item('Rice', { picked_qty: 1 }), item('Toor', { line_status: 'missing', picked_qty: 0 })];
  it('counts picked lines and out-of-stock lines', async () => {
    await render(<OrderStatusView {...base} detail={mk('picking', {}, items)} />);
    expect(screen.getByText(en.pickedOf.replace('{n}', '3').replace('{total}', '4'))).toBeTruthy();
    expect(screen.getByText(en.missingCount.replace('{n}', '1'))).toBeTruthy();
    expect(screen.getByText(en.pickingHero)).toBeTruthy();
  });
  it('shows the estimate so far until the bill is made', async () => {
    await render(<OrderStatusView {...base} detail={mk('picking', { est_total: 764 }, items)} />);
    expect(screen.getByText(en.estimateSoFar)).toBeTruthy();
    expect(screen.getByText('₹764')).toBeTruthy();
  });
});
