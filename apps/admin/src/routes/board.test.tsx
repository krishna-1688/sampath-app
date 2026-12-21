// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t, type BoardOrder } from '@sampath/shared';
import { BoardPage } from './board';
import type { BoardData } from '../features/board/useBoard';

afterEach(cleanup);
const s = t('en').admin.boardPage;
const ord = (id: number, status: string, part: 'morning' | 'evening', extra: Partial<BoardOrder> = {}): BoardOrder => ({ id, status, slot_part: part, kind: 'items', source: 'app', pay_mode: 'cash', total: 410, bill_no: null, bill_flag: false, rider_id: null, customer_name: `Cust${id}`, village: 'Melur', items: 5, first_order: false, created_at: '', ...extra });
const data = (orders: BoardOrder[], over: Partial<BoardData> = {}): BoardData => ({ orders, slots: [{ part: 'morning', capacity: 25, booked: 21, closed: false }, { part: 'evening', capacity: 30, booked: 24, closed: false }], lists_waiting: { count: 0, oldest_at: null }, ...over });
const setup = (d: BoardData | null, over = {}) => {
  const p = { lang: 'en' as const, day: '2027-01-06', now: new Date('2027-01-06T04:00:00Z'), data: d, error: false, onDay: vi.fn(), onRetry: vi.fn(), onBillLists: vi.fn(), ...over };
  render(<BoardPage {...p} />);
  return p;
};

describe('BoardPage (design A1)', () => {
  it('shows both lanes with the places booked', () => {
    setup(data([]));
    expect(screen.getByText(s.booked.replace('{booked}', '21').replace('{cap}', '25'))).toBeTruthy();
    expect(screen.getByText(s.booked.replace('{booked}', '24').replace('{cap}', '30'))).toBeTruthy();
  });
  it('puts a card in its lane and column with number, total, customer, village, items and badges', () => {
    setup(data([ord(1048, 'placed', 'evening', { source: 'phone', kind: 'phone' }), ord(1040, 'billed', 'evening', { pay_mode: 'upi', first_order: true })]));
    const lane = screen.getByRole('region', { name: s.evening });
    const card = within(lane).getByText('#1048').closest('[data-card]') as HTMLElement;
    expect(within(card).getByText('₹410')).toBeTruthy();
    expect(within(card).getByText(/Cust1048/)).toBeTruthy();
    expect(within(card).getByText(s.items.replace('{n}', '5'))).toBeTruthy();
    expect(within(card).getByText('PHONE')).toBeTruthy();
    expect(within(card).getByText('CASH')).toBeTruthy();
    const billed = within(lane).getByText('#1040').closest('[data-card]') as HTMLElement;
    expect(within(billed).getByText('1ST ORDER')).toBeTruthy();
    expect(within(billed).getByText('UPI')).toBeTruthy();
  });
  it('column counts equal the cards in them', () => {
    setup(data([ord(1, 'placed', 'evening'), ord(2, 'placed', 'evening'), ord(3, 'delivered', 'morning')]));
    const lane = screen.getByRole('region', { name: s.evening });
    expect(within(within(lane).getByRole('group', { name: s.col.placed })).getByTestId('count').textContent).toBe('2');
    const morning = screen.getByRole('region', { name: s.morning });
    expect(within(within(morning).getByRole('group', { name: s.col.delivered })).getByTestId('count').textContent).toBe('1');
  });
  it('a long column shows three cards and "+ n more"', () => {
    setup(data([1, 2, 3, 4, 5].map((i) => ord(i, 'delivered', 'morning'))));
    expect(screen.getByText(s.more.replace('{n}', '2'))).toBeTruthy();
    expect(screen.queryByText('#5')).toBeNull();
  });
  it('shows LOCKED AT 1 PM on the evening lane after 1 PM on the same day only', () => {
    setup(data([]), { now: new Date('2027-01-06T08:00:00Z') });
    expect(screen.getByText(s.locked)).toBeTruthy();
    cleanup();
    setup(data([]), { now: new Date('2027-01-06T04:00:00Z') });
    expect(screen.queryByText(s.locked)).toBeNull();
  });
  it('shows the lists-waiting banner with a Bill now button', () => {
    const p = setup(data([], { lists_waiting: { count: 2, oldest_at: '2027-01-06T04:00:00Z' } }));
    expect(screen.getByText(s.listsWaiting.replace('{n}', '2'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: s.billNow }));
    expect(p.onBillLists).toHaveBeenCalled();
  });
  it('a bill flag is marked on the card', () => {
    setup(data([ord(9, 'billed', 'evening', { bill_flag: true, bill_no: 'SD-0418' })]));
    expect(screen.getByText(s.flagged)).toBeTruthy();
    expect(screen.getByText(/SD-0418/)).toBeTruthy();
  });
  it('Today and Tomorrow switch the day', () => {
    const p = setup(data([]));
    fireEvent.click(screen.getByRole('button', { name: s.tomorrow }));
    expect(p.onDay).toHaveBeenCalledWith('2027-01-07');
    fireEvent.click(screen.getByRole('button', { name: s.today }));
    expect(p.onDay).toHaveBeenCalledWith('2027-01-06');
  });
  it('shows an error with retry', () => {
    const p = setup(null, { error: true });
    fireEvent.click(screen.getByRole('button', { name: s.retry }));
    expect(p.onRetry).toHaveBeenCalled();
    expect(screen.getByText(s.loadError)).toBeTruthy();
  });
});

describe('BoardPage actions (M9.4, M9.5)', () => {
  const riders = [{ id: 'r1', name: 'Murugan', phone: null }, { id: 'r2', name: 'Selvi', phone: null }];
  const act = (over = {}) => ({ selected: [] as number[], onToggle: vi.fn(), onEnterBill: vi.fn(), riders, onAssign: vi.fn(), assignNote: null as string | null, ...over });
  it('a packed card has an Enter bill button', () => {
    const a = act();
    setup(data([ord(1043, 'packed', 'evening')]), { actions: a });
    fireEvent.click(screen.getByRole('button', { name: `${s.enterBill} #1043` }));
    expect(a.onEnterBill).toHaveBeenCalledWith(expect.objectContaining({ id: 1043 }));
  });
  it('only billed cards can be selected', () => {
    const a = act();
    setup(data([ord(1, 'billed', 'evening'), ord(2, 'placed', 'evening'), ord(3, 'out', 'evening')]), { actions: a });
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    fireEvent.click(screen.getByRole('checkbox', { name: `${s.assign.select} #1` }));
    expect(a.onToggle).toHaveBeenCalledWith(1);
  });
  it('with cards selected it shows the count, a rider list and assigns to the chosen rider', () => {
    const a = act({ selected: [1, 4] });
    setup(data([ord(1, 'billed', 'evening'), ord(4, 'billed', 'evening')]), { actions: a });
    expect(screen.getByText(s.assign.selected.replace('{n}', '2'))).toBeTruthy();
    const assignBtn = screen.getByRole('button', { name: s.assign.button }) as HTMLButtonElement;
    expect(assignBtn.disabled).toBe(true); // no rider chosen yet
    fireEvent.change(screen.getByLabelText(s.assign.pick), { target: { value: 'r2' } });
    expect(assignBtn.disabled).toBe(false);
    fireEvent.click(assignBtn);
    expect(a.onAssign).toHaveBeenCalledWith('r2');
  });
  it('shows the result of the last assignment', () => {
    setup(data([]), { actions: act({ assignNote: s.assign.err }) });
    expect(screen.getByRole('status', { name: '' }) ?? screen.getByText(s.assign.err)).toBeTruthy();
    expect(screen.getByText(s.assign.err)).toBeTruthy();
  });
  it('no actions prop means a read-only board', () => {
    setup(data([ord(1, 'billed', 'evening'), ord(2, 'packed', 'evening')]));
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: new RegExp(s.enterBill) })).toBeNull();
  });
});

describe('BoardPage pick links (M10.2)', () => {
  it('placed and picking cards link to the picking screen when a link builder is given', () => {
    setup(data([ord(1, 'placed', 'evening'), ord(2, 'picking', 'evening'), ord(3, 'packed', 'evening')]), { pickHref: (o: { id: number }) => `/pick/${o.id}` });
    const links = screen.getAllByRole('link', { name: new RegExp(s.pickLink) });
    expect(links.map((a) => a.getAttribute('href')).sort()).toEqual(['/pick/1', '/pick/2']);
  });
  it('no link builder means no pick links', () => {
    setup(data([ord(1, 'placed', 'evening')]));
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});

describe('BoardPage detail links (M9.2)', () => {
  it('each card links to its order page when a builder is given', () => {
    setup(data([ord(7, 'packed', 'evening')]), { detailHref: (o: { id: number }) => `/orders/${o.id}` });
    expect(screen.getByRole('link', { name: new RegExp(`${s.openOrder} #7`) }).getAttribute('href')).toBe('/orders/7');
  });
});
