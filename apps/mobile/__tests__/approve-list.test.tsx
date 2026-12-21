import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { ListError } from '@sampath/api';
import { OrderStatusView } from '../src/features/order/OrderStatusView';
import { useApproveList } from '../src/features/order/useApproveList';

jest.setTimeout(30000);
const en = t('en').orderPage;
const mk = (over: Record<string, unknown> = {}): OrderDetail => ({
  order: { id: 51, kind: 'list', status: 'priced', slot_day: '2027-01-05', slot_part: 'morning', total: 1283, bill_no: 'SB-2296', missing_rule: 'call', created_at: '2027-01-04T05:00:00Z', rider_name: null, rider_phone: null, shop_phone: '+910000000000', est_total: null, final_total: 1283, fee: 0, paid_upi: 0, paid_cash: 0, pay_mode: 'cash', list_note: null, shop_note: 'no fresh paneer', item_count: 18, billed_at: null, packed_by: null, customer_name: null, village: null, rating: null, ...over } as OrderDetail['order'],
  items: [], events: [],
});
const base = { lang: 'en' as const, error: false, onRetry: jest.fn(), onCall: jest.fn(), onEdit: jest.fn(), today: '2027-01-04' };

describe('priced list: approve block (design 22)', () => {
  it('shows only the total, bill number, item count and shop note, and approves', async () => {
    const onApprove = jest.fn();
    await render(<OrderStatusView {...base} detail={mk()} onApprove={onApprove} approving={false} approveNote={null} />);
    expect(screen.getByText(en.listReady)).toBeTruthy();
    expect(screen.getAllByText('₹1,283').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(en.listBillNo.replace('{no}', 'SB-2296'))).toBeTruthy();
    expect(screen.getByText(en.listItems.replace('{n}', '18'))).toBeTruthy();
    expect(screen.getByText('no fresh paneer')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.listApprove }));
    expect(onApprove).toHaveBeenCalled();
  });
  it('without a shop note that section is not shown', async () => {
    await render(<OrderStatusView {...base} detail={mk({ shop_note: null })} onApprove={jest.fn()} approving={false} approveNote={null} />);
    expect(screen.queryByText(en.listShopNote)).toBeNull();
  });
  it('is disabled while approving and shows a note on failure', async () => {
    const onApprove = jest.fn();
    await render(<OrderStatusView {...base} detail={mk()} onApprove={onApprove} approving approveNote={en.listApproveError} />);
    await fireEvent.press(screen.getByRole('button', { name: en.listApproving }));
    expect(onApprove).not.toHaveBeenCalled();
    expect(screen.getByText(en.listApproveError)).toBeTruthy();
  });
  it('shows no approve button for other statuses or ordinary orders', async () => {
    await render(<OrderStatusView {...base} detail={mk({ status: 'placed' })} onApprove={jest.fn()} approving={false} approveNote={null} />);
    expect(screen.queryByRole('button', { name: en.listApprove })).toBeNull();
  });
});

describe('useApproveList', () => {
  const labels = { error: 'bad', approved: 'ok' };
  it('approves once, reloads, and reports success', async () => {
    let release!: () => void;
    const approve = jest.fn(() => new Promise<{ status: 'placed'; repeat: boolean }>((r) => { release = () => r({ status: 'placed', repeat: false }); }));
    const reload = jest.fn();
    const h = await renderHook(() => useApproveList({ api: { approve }, orderId: 51, reload, labels }));
    await act(async () => { void h.result.current.approve(); void h.result.current.approve(); });
    expect(approve).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
    expect(reload).toHaveBeenCalled();
    expect(h.result.current.note).toBe('ok');
  });
  it('a refusal shows the error and still reloads so the screen shows the truth', async () => {
    const approve = jest.fn().mockRejectedValue(new ListError('not_priced', 'x'));
    const reload = jest.fn();
    const h = await renderHook(() => useApproveList({ api: { approve }, orderId: 51, reload, labels }));
    await act(async () => { await h.result.current.approve(); });
    expect(h.result.current.note).toBe('bad');
    expect(h.result.current.approving).toBe(false);
    expect(reload).toHaveBeenCalled();
  });
});
