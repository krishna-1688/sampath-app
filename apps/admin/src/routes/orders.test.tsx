// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import type { StaffOrderDetail } from '@sampath/api';
import { OrderDetailPage, type OrderDetailPageProps } from './orders';

afterEach(cleanup);
const s = t('en').admin.orderDetail;
const mk = (over: Partial<StaffOrderDetail['order']> = {}, extra: Partial<StaffOrderDetail> = {}): StaffOrderDetail => ({
  order: { id: 1045, kind: 'items', source: 'app', status: 'placed', slot_day: '2027-01-06', slot_part: 'evening', est_total: 500, final_total: null, fee: 0, bill_no: null, paid_upi: 0, paid_cash: 0, pay_mode: 'cod', missing_rule: 'call', note: 'Gate code 4', list_note: null, created_at: '2027-01-05T05:00:00Z', rider_id: null, rider_name: null, rider_phone: null, ...over },
  customer: { id: 'c', name: 'Meena', phone: '+919876543210', notes: null },
  address: { village: 'Pudhur', landmark: 'Near temple', lat: 11.2, lng: 78.9, km: 3.5, alt_phone: '+919000000009' },
  items: [{ variant_id: 'v1', name_ta: 'பருப்பு', name_en: 'Dal', size: '1 kg', qty: 2, picked_qty: 2, line_status: 'ok', price: 150 }],
  events: [{ status: 'placed', reason: null, at: '2027-01-05T05:00:00Z', by_name: 'Meena' }, { status: 'packed', reason: null, at: '2027-01-05T06:00:00Z', by_name: 'Selvi' }],
  photos: [], ...extra,
});
const setup = (over: Partial<OrderDetailPageProps> = {}) => {
  const p: OrderDetailPageProps = { lang: 'en', role: 'owner', data: mk(), error: null, busy: false, photoUrl: (path) => `https://img/${path}`, onStatus: vi.fn(), onRetry: vi.fn(), ...over };
  render(<OrderDetailPage {...p} />);
  return p;
};

describe('OrderDetailPage (M9.2)', () => {
  it('shows customer notes at the very top', () => {
    setup({ data: mk({}, { customer: { id: 'c', name: 'Meena', phone: '+91', notes: "Don't call, message" } }) });
    const note = screen.getByText("Don't call, message");
    const heading = screen.getByRole('heading', { level: 1 });
    expect(note.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('shows the order, customer call link, alternate number, address and a maps link from the pin', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('1045');
    expect(screen.getByRole('link', { name: new RegExp(s.call) }).getAttribute('href')).toBe('tel:+919876543210');
    expect(screen.getByText(/Near temple/)).toBeTruthy();
    expect(screen.getByRole('link', { name: s.openMap }).getAttribute('href')).toContain('11.2,78.9');
    expect(screen.getByText('+919000000009')).toBeTruthy();
  });
  it('no maps link when the address has no pin', () => {
    setup({ data: mk({}, { address: { village: 'V', landmark: null, lat: null, lng: null, km: null, alt_phone: null } }) });
    expect(screen.queryByRole('link', { name: s.openMap })).toBeNull();
  });
  it('lists items with picked quantity and out-of-stock state', () => {
    setup({ data: mk({}, { items: [{ variant_id: 'v1', name_ta: 'ப', name_en: 'Dal', size: '1 kg', qty: 2, picked_qty: 2, line_status: 'ok', price: 150 }, { variant_id: 'v2', name_ta: 'ப', name_en: 'Salt', size: null, qty: 1, picked_qty: 0, line_status: 'missing', price: 20 }] }) });
    expect(screen.getByText(/Dal/)).toBeTruthy();
    expect(screen.getByText(s.picked.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText(/Salt/).closest('li')?.textContent).toContain(t('en').admin.pickPage.outBadge);
  });
  it('shows bill number, totals, payments, missing rule and rider', () => {
    setup({ data: mk({ status: 'out', bill_no: 'SD-9', final_total: 510, paid_upi: 100, paid_cash: 0, rider_name: 'Murugan', rider_phone: '+91111' }) });
    expect(screen.getByText('SD-9')).toBeTruthy();
    expect(screen.getByText('₹510')).toBeTruthy();
    expect(screen.getByText(s.paid.replace('{upi}', '₹100').replace('{cash}', '₹0'))).toBeTruthy();
    expect(screen.getByText(s.rules.call)).toBeTruthy();
    expect(screen.getByText('Murugan')).toBeTruthy();
  });
  it('history names who did each step', () => {
    setup();
    const hist = screen.getByRole('region', { name: s.history });
    expect(within(hist).getByText(/Selvi/)).toBeTruthy();
    expect(within(hist).getByText(new RegExp(s.status.packed))).toBeTruthy();
  });
  it('shows only the next statuses the signed-in role may set, never billed (that needs a bill number)', () => {
    setup({ role: 'picker', data: mk({ status: 'placed' }) });
    expect(screen.getByRole('button', { name: s.moveTo.replace('{status}', s.status.picking) })).toBeTruthy();
    expect(screen.queryByRole('button', { name: s.moveTo.replace('{status}', s.status.billed) })).toBeNull();
    cleanup();
    setup({ role: 'billing', data: mk({ status: 'placed' }) });
    expect(screen.queryByRole('button', { name: s.moveTo.replace('{status}', s.status.picking) })).toBeNull();
    cleanup();
    setup({ role: 'owner', data: mk({ status: 'packed' }) });
    expect(screen.queryByRole('button', { name: s.moveTo.replace('{status}', s.status.billed) })).toBeNull();
    expect(screen.getByRole('button', { name: s.moveTo.replace('{status}', s.status.cancelled) })).toBeTruthy();
  });
  it('a finished order has no status buttons', () => {
    setup({ data: mk({ status: 'delivered' }) });
    expect(screen.queryAllByRole('button', { name: /Move to/ })).toHaveLength(0);
  });
  it('a status move that needs no reason is sent at once', () => {
    const p = setup({ role: 'owner', data: mk({ status: 'placed' }) });
    fireEvent.click(screen.getByRole('button', { name: s.moveTo.replace('{status}', s.status.picking) }));
    expect(p.onStatus).toHaveBeenCalledWith('picking', undefined);
  });
  it('cancelling asks for a reason first and refuses an empty one', () => {
    const p = setup({ role: 'owner', data: mk({ status: 'placed' }) });
    fireEvent.click(screen.getByRole('button', { name: s.moveTo.replace('{status}', s.status.cancelled) }));
    expect(p.onStatus).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: s.confirm }));
    expect(screen.getByRole('alert').textContent).toBe(s.reasonNeeded);
    fireEvent.change(screen.getByLabelText(s.reason), { target: { value: ' customer asked ' } });
    fireEvent.click(screen.getByRole('button', { name: s.confirm }));
    expect(p.onStatus).toHaveBeenCalledWith('cancelled', 'customer asked');
  });
  it('marks phone orders and shows list photos', () => {
    setup({ data: mk({ source: 'phone' }, { photos: [{ path: 'lists/a.jpg' }] }) });
    expect(screen.getByText(s.phoneBadge)).toBeTruthy();
    expect(screen.getByRole('img', { name: s.photos }).getAttribute('src')).toBe('https://img/lists/a.jpg');
  });
  it('disables buttons while saving, shows a save error, and a load error with retry', () => {
    setup({ busy: true });
    expect((screen.getAllByRole('button', { name: /Move to/ })[0] as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    setup({ error: 'unknown' });
    expect(screen.getByRole('alert').textContent).toContain(s.error);
    cleanup();
    const p = setup({ data: null, error: 'load' });
    fireEvent.click(screen.getByRole('button', { name: s.retry }));
    expect(p.onRetry).toHaveBeenCalled();
  });
  it('uses Tamil names in Tamil', () => {
    setup({ lang: 'ta' });
    expect(screen.getByText(/பருப்பு/)).toBeTruthy();
  });
});
