// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import type { WaitingList } from '@sampath/api';
import { ListsPage } from './lists';
import { ListDetailPage, type ListDetailPageProps } from './lists.detail';

afterEach(cleanup);
const NOW = new Date('2027-01-04T08:50:00Z');
const list = (id: number, at: string, over: Partial<WaitingList> = {}): WaitingList => ({ order_id: id, created_at: at, customer_name: 'Anitha', customer_phone: '+919876543210', customer_notes: null, village: 'Pudhur', note: 'monthly', missing_rule: 'replace', pay_mode: 'upi', slot_day: '2027-01-05', slot_part: 'morning', trust_limit: null, first_order: false, photos: ['u/d/1.jpg', 'u/d/2.jpg'], ...over });

describe('ListsPage (M11.4)', () => {
  const s = t('en').admin.listsPage;
  it('lists oldest first with waiting minutes and a link to each', () => {
    render(<ListsPage lang="en" lists={[list(2, '2027-01-04T08:30:00Z'), list(1, '2027-01-04T08:19:00Z')]} now={NOW} error={null} onRetry={vi.fn()} detailHref={(l) => `/lists/${l.order_id}`} />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]!.textContent).toContain('#1');
    expect(within(items[0]!).getByText(s.waiting.replace('{n}', '31'))).toBeTruthy();
    expect(within(items[1]!).getByText(s.waiting.replace('{n}', '20'))).toBeTruthy();
    expect(within(items[0]!).getByRole('link', { name: new RegExp(s.open) }).getAttribute('href')).toBe('/lists/1');
  });
  it('shows the photo count and a first-order badge', () => {
    render(<ListsPage lang="en" lists={[list(1, '2027-01-04T08:19:00Z', { first_order: true })]} now={NOW} error={null} onRetry={vi.fn()} detailHref={() => '#'} />);
    expect(screen.getByText(s.photos.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText(s.first)).toBeTruthy();
  });
  it('says when nothing waits, and shows a load error with retry', () => {
    render(<ListsPage lang="en" lists={[]} now={NOW} error={null} onRetry={vi.fn()} detailHref={() => '#'} />);
    expect(screen.getByText(s.empty)).toBeTruthy();
    cleanup();
    const onRetry = vi.fn();
    render(<ListsPage lang="en" lists={[]} now={NOW} error="load" onRetry={onRetry} detailHref={() => '#'} />);
    fireEvent.click(screen.getByRole('button', { name: s.retry }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('ListDetailPage (design A2)', () => {
  const d = t('en').admin.listDetail;
  const setup = (over: Partial<ListDetailPageProps> = {}) => {
    const p: ListDetailPageProps = { lang: 'en', list: list(214, '2027-01-04T08:19:00Z'), urls: ['https://img/1', 'https://img/2'], now: NOW, busy: false, error: null, errorDetail: undefined, done: null, onSend: vi.fn(), backHref: '/', ...over };
    render(<ListDetailPage {...p} />);
    return p;
  };
  const fill = (no: string, amount: string, items = '10') => {
    fireEvent.change(screen.getByLabelText(d.billNo), { target: { value: no } });
    fireEvent.change(screen.getByLabelText(d.amount), { target: { value: amount } });
    fireEvent.change(screen.getByLabelText(d.items), { target: { value: items } });
  };
  it('titles the page and shows waiting time and a call link', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('List #214 · Anitha, Pudhur');
    expect(screen.getByText(d.waiting.replace('{n}', '31'))).toBeTruthy();
    expect(screen.getAllByRole('link', { name: d.call.replace('{name}', 'Anitha') })[0]!.getAttribute('href')).toBe('tel:+919876543210');
  });
  it('shows page 1, switches pages, rotates in 90 degree steps and zooms', () => {
    setup();
    const img = () => screen.getByRole('img', { name: /1|2/ }) as HTMLImageElement;
    expect(img().src).toBe('https://img/1');
    fireEvent.click(screen.getByRole('button', { name: d.page.replace('{n}', '2') }));
    expect(img().src).toBe('https://img/2');
    fireEvent.click(screen.getByRole('button', { name: d.rotate }));
    expect(img().style.transform).toContain('rotate(90deg)');
    fireEvent.click(screen.getByRole('button', { name: d.zoomIn }));
    expect(img().style.transform).toContain('scale(1.25)');
    fireEvent.click(screen.getByRole('button', { name: d.zoomOut }));
    fireEvent.click(screen.getByRole('button', { name: d.zoomOut }));
    expect(img().style.transform).toContain('scale(0.75)');
  });
  it('shows the customer note and customer notes', () => {
    setup({ list: list(214, '2027-01-04T08:19:00Z', { note: 'no fresh paneer', customer_notes: 'Message only' }) });
    expect(screen.getByText('no fresh paneer')).toBeTruthy();
    expect(screen.getByText('Message only')).toBeTruthy();
  });
  it('sends the typed bill: trimmed number, parsed amount, item count, note', () => {
    const p = setup();
    fill(' SB-2296 ', '1,283', '10');
    fireEvent.change(screen.getByLabelText(d.note.replace('{name}', 'Anitha')), { target: { value: 'no paneer' } });
    fireEvent.click(screen.getByRole('button', { name: d.send.replace('{name}', 'Anitha') }));
    expect(p.onSend).toHaveBeenCalledWith({ billNo: 'SB-2296', amount: 1283, itemCount: 10, note: 'no paneer', sendAnyway: false });
  });
  it('previews exactly what the customer sees', () => {
    setup();
    fill('SB-1', '1,283');
    const box = screen.getByRole('region', { name: d.sees.replace('{name}', 'Anitha') });
    expect(within(box).getByText('₹1,283')).toBeTruthy();
    expect(within(box).getByText(d.ready)).toBeTruthy();
  });
  it('refuses a missing number, a bad amount and a bad item count without calling the server', () => {
    const p = setup();
    const send = () => fireEvent.click(screen.getByRole('button', { name: d.send.replace('{name}', 'Anitha') }));
    fill('', '800'); send();
    expect(screen.getByRole('alert').textContent).toBe(d.err.bill_no_required);
    fill('X', 'abc'); send();
    expect(screen.getByRole('alert').textContent).toBe(d.err.bad_amount);
    fill('X', '800', '0'); send();
    expect(screen.getByRole('alert').textContent).toBe(d.err.bad_item_count);
    expect(p.onSend).not.toHaveBeenCalled();
  });
  it('warns under the minimum and needs Send anyway; over the minimum shows the tick', () => {
    const p = setup();
    fill('SB-1', '450');
    expect(screen.getByText(d.underMin.replace('{min}', '500'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: d.send.replace('{name}', 'Anitha') }));
    expect(p.onSend).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(d.err.below_list_min);
    fireEvent.click(screen.getByLabelText(d.sendAnyway));
    fireEvent.click(screen.getByRole('button', { name: d.send.replace('{name}', 'Anitha') }));
    expect(p.onSend).toHaveBeenCalledWith(expect.objectContaining({ amount: 450, sendAnyway: true }));
    cleanup();
    setup();
    fill('SB-1', '800');
    expect(screen.getByText(d.overMin.replace('{min}', '500'))).toBeTruthy();
    expect(screen.queryByLabelText(d.sendAnyway)).toBeNull();
  });
  it('shows free delivery from 1500 and the two-places notice over 40 items', () => {
    setup();
    fill('SB-1', '1,499', '41');
    expect(screen.getByText(d.freeFrom.replace('{n}', '1,500'))).toBeTruthy();
    expect(screen.getByText(d.twoPlaces.replace('{n}', '40'))).toBeTruthy();
    fill('SB-1', '1,500', '10');
    expect(screen.getByText(d.free)).toBeTruthy();
  });
  it('shows the server refusal, naming the other order for a taken number', () => {
    setup({ error: 'bill_no_taken', errorDetail: '1042' });
    expect(screen.getByRole('alert').textContent).toBe(d.err.bill_no_taken.replace('{n}', '1042'));
  });
  it('disables sending while busy', () => {
    setup({ busy: true });
    expect((screen.getByRole('button', { name: d.send.replace('{name}', 'Anitha') }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('after sending it says so, and says when the order went straight to placed', () => {
    setup({ done: { status: 'priced', fee: 0, places: 1 } });
    expect(screen.getByText(d.sent)).toBeTruthy();
    cleanup();
    setup({ done: { status: 'placed', fee: 0, places: 1 } });
    expect(screen.getByText(d.sentPlaced)).toBeTruthy();
    expect(screen.getByRole('link', { name: d.back }).getAttribute('href')).toBe('/');
  });
  it('says when a photo could not load', () => {
    setup({ urls: ['', 'https://img/2'] });
    expect(screen.getByText(d.noPhoto)).toBeTruthy();
  });
});
