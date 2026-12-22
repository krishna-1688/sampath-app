// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveRider } from '@sampath/api';
import { t } from '@sampath/shared';
import { setCashService } from '../../boardService';
import { LiveRiders } from './LiveRiders';

// D-037: the shop sees where each rider is.
const s = t('en').admin.live;
const arun: LiveRider = { rider_id: 'a', name: 'Arun', phone: '+919999900002', out: 2, at: { lat: 11.19, lng: 78.87 }, seconds_ago: 20, km: 1.2 };
const wire = (ridersLive: () => Promise<LiveRider[]>) => setCashService({ ridersLive } as never);
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); setCashService(null); });

describe('LiveRiders', () => {
  it('lists each rider with orders, distance, age, a map link and a call link', async () => {
    wire(async () => [arun]);
    render(<LiveRiders lang="en" />);
    await tick(0);
    const row = within(screen.getByRole('listitem'));
    expect(row.getByText('Arun')).toBeTruthy();
    expect(row.getByText(s.orders.replace('{n}', '2'))).toBeTruthy();
    expect(row.getByText(`${s.fromShop.replace('{d}', '1.2 km')} · ${s.now}`)).toBeTruthy();
    const map = row.getByRole('link', { name: `${s.openMap} Arun` });
    expect(map.getAttribute('href')).toBe('https://www.google.com/maps/search/?api=1&query=11.19,78.87');
    expect(map.getAttribute('target')).toBe('_blank');
    expect(map.getAttribute('rel')).toContain('noreferrer');
    expect(row.getByRole('link', { name: `${s.call} Arun` }).getAttribute('href')).toBe('tel:+919999900002');
  });
  it('an old place says how old; no place says so and has no map link; no name shows the phone number', async () => {
    wire(async () => [{ ...arun, seconds_ago: 400, out: 1 }, { ...arun, rider_id: 'b', name: null, at: null, seconds_ago: null, km: null }]);
    render(<LiveRiders lang="en" />);
    await tick(0);
    const [one, two] = screen.getAllByRole('listitem').map((li) => within(li));
    expect(one!.getByText(`${s.fromShop.replace('{d}', '1.2 km')} · ${s.minutesAgo.replace('{n}', '6')}`)).toBeTruthy();
    expect(one!.getByText(s.order)).toBeTruthy();
    expect(two!.getByText('+919999900002')).toBeTruthy();
    expect(two!.getByText(s.noPlace)).toBeTruthy();
    expect(two!.queryByRole('link', { name: /Open map/ })).toBeNull();
  });
  it('asks again every 15 seconds; keeps the list when one answer fails; stops when the page closes', async () => {
    const f = vi.fn<() => Promise<LiveRider[]>>().mockResolvedValueOnce([arun]).mockRejectedValueOnce(new Error('net')).mockResolvedValue([]);
    wire(f);
    const { unmount } = render(<LiveRiders lang="en" />);
    await tick(0);
    await tick(15_000);
    expect(screen.getByText('Arun')).toBeTruthy();
    await tick(15_000);
    expect(screen.queryByText('Arun')).toBeNull();
    unmount();
    await tick(60_000);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('shows nothing when nobody is out, before the first answer, or without a service', async () => {
    const { container, unmount } = render(<LiveRiders lang="en" />);
    await tick(0);
    expect(container.innerHTML).toBe('');
    unmount();
    wire(async () => []);
    const b = render(<LiveRiders lang="en" />);
    await tick(0);
    expect(b.container.innerHTML).toBe('');
  });
});
