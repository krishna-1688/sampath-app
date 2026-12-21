// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import { NewOrderPage, type NewOrderPageProps } from './orders.new';

afterEach(cleanup);
const s = t('en').admin.newOrder;
const cust = { id: 'u1', name: 'Meena', phone: '+919876543210', notes: 'Message only', blocked: false, addresses: [{ id: 'a1', label: 'home', village: 'Pudhur', landmark: null, km: 3, zone: 'A' }, { id: 'a2', label: null, village: 'Town', landmark: 'Bus stand', km: 1, zone: 'B' }] };
const item = { id: 'p1', name_ta: 'அரிசி', name_en: 'Rice', brand: null, category_id: 1, image: null, available: true, variants: [{ id: 'v1', size: '1 kg', price: 60, mrp: 70, available: true, max_qty: 10, off_pct: 14 }, { id: 'v2', size: '5 kg', price: 280, mrp: 300, available: false, max_qty: 10, off_pct: 7 }] };
const setup = (over: Partial<NewOrderPageProps> = {}) => {
  const p: NewOrderPageProps = {
    lang: 'en', customer: null, notFound: false, blocked: false, addressId: null, results: [], lines: [], names: {}, quote: null,
    slots: [{ day: '2027-01-05', part: 'evening', left: 5, full: false, closed: false, earliest: true }, { day: '2027-01-06', part: 'morning', left: 0, full: true, closed: false, earliest: false }],
    slot: undefined, missingRule: 'call', payMode: 'cash', placed: null, error: null, busy: false, canPlace: false,
    onLookup: vi.fn(), onAddress: vi.fn(), onSearch: vi.fn(), onQty: vi.fn(), onSlot: vi.fn(), onMissing: vi.fn(), onPay: vi.fn(), onPlace: vi.fn(), onReset: vi.fn(), ...over,
  };
  render(<NewOrderPage {...p} />);
  return p;
};

describe('NewOrderPage (M9.3)', () => {
  it('looks a customer up by the typed phone', () => {
    const p = setup();
    fireEvent.change(screen.getByLabelText(s.phone), { target: { value: '98765 43210' } });
    fireEvent.click(screen.getByRole('button', { name: s.find }));
    expect(p.onLookup).toHaveBeenCalledWith('98765 43210');
  });
  it('says when no customer is found, and when one is blocked', () => {
    setup({ notFound: true });
    expect(screen.getByRole('alert').textContent).toBe(s.notFound);
    cleanup();
    setup({ customer: cust, blocked: true });
    expect(screen.getByText(s.blocked)).toBeTruthy();
  });
  it('shows the customer and their note, and lets staff choose an address', () => {
    const p = setup({ customer: cust });
    expect(screen.getByText(/Meena/)).toBeTruthy();
    expect(screen.getByText('Message only')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Town/ }));
    expect(p.onAddress).toHaveBeenCalledWith('a2');
  });
  it('a customer with no address is told so', () => {
    setup({ customer: { ...cust, addresses: [] } });
    expect(screen.getByText(s.noAddress)).toBeTruthy();
  });
  it('searches and adds an available variant, not an unavailable one', () => {
    const p = setup({ customer: cust, addressId: 'a1', results: [item] });
    fireEvent.change(screen.getByLabelText(s.search), { target: { value: 'rice' } });
    fireEvent.click(screen.getByRole('button', { name: s.searchBtn }));
    expect(p.onSearch).toHaveBeenCalledWith('rice');
    fireEvent.click(screen.getByRole('button', { name: s.add.replace('{name}', 'Rice, 1 kg') }));
    expect(p.onQty).toHaveBeenCalledWith('v1', 1);
    expect((screen.getByRole('button', { name: s.add.replace('{name}', 'Rice, 5 kg') }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('shows order lines with quantity buttons that add and remove', () => {
    const p = setup({ customer: cust, addressId: 'a1', results: [item], lines: [{ variant_id: 'v1', qty: 2 }], names: { v1: 'Rice, 1 kg' } });
    const list = screen.getByRole('region', { name: s.lines });
    expect(within(list).getByText(/Rice, 1 kg/)).toBeTruthy();
    expect(within(list).getByText('2')).toBeTruthy();
    fireEvent.click(within(list).getByRole('button', { name: s.add.replace('{name}', 'Rice, 1 kg') }));
    expect(p.onQty).toHaveBeenCalledWith('v1', 3);
    fireEvent.click(within(list).getByRole('button', { name: s.remove.replace('{name}', 'Rice, 1 kg') }));
    expect(p.onQty).toHaveBeenCalledWith('v1', 1);
  });
  it('shows the quote and warns below the minimum', () => {
    setup({ customer: cust, addressId: 'a1', lines: [{ variant_id: 'v1', qty: 1 }], names: { v1: 'Rice' }, quote: { subtotal: 60, delivery_fee: 10, total: 70, below_min: true, min_order: 300 } as never });
    expect(screen.getByText('₹70')).toBeTruthy();
    expect(screen.getByText(s.belowMin.replace('{n}', '300'))).toBeTruthy();
  });
  it('lists slots, full ones disabled, and an automatic choice', () => {
    const p = setup({ customer: cust });
    const sel = screen.getByLabelText(s.slot) as HTMLSelectElement;
    expect([...sel.options].map((o) => o.value)).toEqual(['', '2027-01-05|evening', '2027-01-06|morning']);
    expect(sel.options[2]!.disabled).toBe(true);
    fireEvent.change(sel, { target: { value: '2027-01-05|evening' } });
    expect(p.onSlot).toHaveBeenCalledWith({ day: '2027-01-05', part: 'evening' });
    fireEvent.change(sel, { target: { value: '' } });
    expect(p.onSlot).toHaveBeenLastCalledWith(undefined);
  });
  it('chooses the missing rule and how they pay', () => {
    const p = setup({ customer: cust });
    fireEvent.change(screen.getByLabelText(s.missing), { target: { value: 'replace' } });
    expect(p.onMissing).toHaveBeenCalledWith('replace');
    fireEvent.change(screen.getByLabelText(s.pay), { target: { value: 'upi' } });
    expect(p.onPay).toHaveBeenCalledWith('upi');
  });
  it('Place order is disabled until it can place, then calls place', () => {
    setup({ customer: cust, canPlace: false });
    expect((screen.getByRole('button', { name: s.place }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const p = setup({ customer: cust, canPlace: true });
    fireEvent.click(screen.getByRole('button', { name: s.place }));
    expect(p.onPlace).toHaveBeenCalled();
  });
  it('shows a readable message for a refusal, and the unknown message otherwise', () => {
    setup({ customer: cust, error: 'below_min' });
    expect(screen.getByRole('alert').textContent).toBe(s.err.below_min);
    cleanup();
    setup({ customer: cust, error: 'weird' });
    expect(screen.getByRole('alert').textContent).toBe(s.err.unknown);
  });
  it('after placing it shows the order number with a link and a New order button', () => {
    const p = setup({ customer: cust, placed: { order_id: 77, total: 130 } });
    expect(screen.getByText(s.placed.replace('{id}', '77').replace('{total}', '₹130'))).toBeTruthy();
    expect(screen.getByRole('link', { name: s.view }).getAttribute('href')).toBe('/orders/77');
    fireEvent.click(screen.getByRole('button', { name: s.again }));
    expect(p.onReset).toHaveBeenCalled();
  });
});
