// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { NewOrderRoute } from './orders.new.route';
import { setStaffService } from '../boardService';

afterEach(() => { cleanup(); setStaffService(null); });
const s = t('en').admin.newOrder;

describe('NewOrderRoute', () => {
  it('finds a customer through the service and shows them', async () => {
    const api = { findCustomer: vi.fn().mockResolvedValue({ id: 'u', name: 'Meena', phone: '+91987', notes: null, blocked: false, addresses: [] }), slots: vi.fn().mockResolvedValue([]), search: vi.fn(), quote: vi.fn(), placePhoneOrder: vi.fn() };
    setStaffService(api as never);
    render(<NewOrderRoute lang="en" />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(s.phone), { target: { value: '9876543210' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: s.find })); });
    expect(api.findCustomer).toHaveBeenCalledWith('9876543210');
    expect(screen.getByText(/Meena/)).toBeTruthy();
  });
  it('without a service a lookup fails quietly instead of crashing the page', async () => {
    render(<NewOrderRoute lang="en" />);
    await act(async () => {});
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(s.title);
  });
});
