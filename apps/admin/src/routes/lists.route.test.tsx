// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { ListDetailRoute, ListsRoute } from './lists.route';
import { setListsService, setPhotoSigner } from '../boardService';

afterEach(() => { cleanup(); setListsService(null); setPhotoSigner(null); });
const s = t('en').admin.listsPage;
const d = t('en').admin.listDetail;
const l = { order_id: 7, created_at: '2027-01-04T08:19:00Z', customer_name: 'Anitha', customer_phone: '+91987', customer_notes: null, village: 'Pudhur', note: null, missing_rule: 'call', pay_mode: 'cash', slot_day: '2027-01-05', slot_part: 'morning', trust_limit: null, first_order: false, photos: ['u/7/1.jpg'] };

describe('list routes', () => {
  it('the queue shows waiting lists from the service', async () => {
    setListsService({ queue: vi.fn().mockResolvedValue([l]), price: vi.fn() } as never);
    render(<ListsRoute lang="en" now={new Date('2027-01-04T08:50:00Z')} />);
    await act(async () => {});
    expect(screen.getByText(/#7/)).toBeTruthy();
    expect(screen.getByText(s.waiting.replace('{n}', '31'))).toBeTruthy();
  });
  it('without a service the queue shows a load error', async () => {
    render(<ListsRoute lang="en" />);
    await act(async () => {});
    expect(screen.getByRole('alert').textContent).toContain(s.loadError);
  });
  it('the detail route signs photos, and sending prices the list', async () => {
    const price = vi.fn().mockResolvedValue({ status: 'priced', fee: 0, places: 1 });
    setListsService({ queue: vi.fn().mockResolvedValue([l]), price } as never);
    setPhotoSigner(async (p) => `https://signed/${p}`);
    render(<ListDetailRoute orderId={7} lang="en" now={new Date('2027-01-04T08:50:00Z')} />);
    await act(async () => {});
    expect((screen.getByRole('img') as HTMLImageElement).src).toBe('https://signed/u/7/1.jpg');
    fireEvent.change(screen.getByLabelText(d.billNo), { target: { value: 'L-1' } });
    fireEvent.change(screen.getByLabelText(d.amount), { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText(d.items), { target: { value: '12' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: d.send.replace('{name}', 'Anitha') })); });
    expect(price).toHaveBeenCalledWith({ orderId: 7, billNo: 'L-1', amount: 800, itemCount: 12, note: null, sendAnyway: false });
    expect(screen.getByText(d.sent)).toBeTruthy();
  });
});
