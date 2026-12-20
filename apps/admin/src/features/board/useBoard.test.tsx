// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { BoardOrder } from '@sampath/shared';
import { useBoard, type BoardData } from './useBoard';

afterEach(cleanup);
const ord = (id: number): BoardOrder => ({ id, status: 'placed', slot_part: 'evening', kind: 'items', source: 'app', pay_mode: 'cash', total: 100, bill_no: null, bill_flag: false, rider_id: null, customer_name: 'A', village: 'V', items: 1, first_order: false, created_at: '' });
const data = (...ids: number[]): BoardData => ({ orders: ids.map(ord), slots: [], lists_waiting: { count: 0, oldest_at: null } });

function setup(loads: BoardData[]) {
  let push: () => void = () => {};
  const api = { boardDay: vi.fn().mockImplementation(async () => loads.shift() ?? data()) };
  const playSound = vi.fn();
  const unsub = vi.fn();
  const subscribe = vi.fn((cb: () => void) => { push = cb; return unsub; });
  const hook = renderHook(() => useBoard({ api, day: '2027-01-06', subscribe, playSound }));
  return { hook, api, playSound, unsub, fire: () => act(async () => { push(); }) };
}

describe('useBoard (M9.1)', () => {
  it('loads the board without a sound the first time', async () => {
    const s = setup([data(1, 2)]);
    await act(async () => {});
    expect(s.hook.result.current.data!.orders).toHaveLength(2);
    expect(s.playSound).not.toHaveBeenCalled();
  });
  it('a realtime change adds the new card and plays the sound once, even for two new orders', async () => {
    const s = setup([data(1), data(1, 2, 3)]);
    await act(async () => {});
    await s.fire();
    expect(s.hook.result.current.data!.orders.map((o) => o.id)).toEqual([1, 2, 3]);
    expect(s.playSound).toHaveBeenCalledTimes(1);
  });
  it('a change that adds no order (a status move) makes no sound', async () => {
    const s = setup([data(1), data(1)]);
    await act(async () => {});
    await s.fire();
    expect(s.playSound).not.toHaveBeenCalled();
  });
  it('every change refetches the whole board, so a missed event cannot leave a card out', async () => {
    const s = setup([data(1), data(1, 2)]);
    await act(async () => {});
    await s.fire();
    expect(s.api.boardDay).toHaveBeenCalledTimes(2);
    expect(s.api.boardDay).toHaveBeenLastCalledWith('2027-01-06');
  });
  it('a failed load shows an error and keeps the last good board', async () => {
    const api = { boardDay: vi.fn().mockResolvedValueOnce(data(1)).mockRejectedValueOnce(new Error('net')) };
    let push: () => void = () => {};
    const { result } = renderHook(() => useBoard({ api, day: 'd', subscribe: (cb) => { push = cb; return () => {}; }, playSound: vi.fn() }));
    await act(async () => {});
    await act(async () => { push(); });
    expect(result.current.error).toBe(true);
    expect(result.current.data!.orders).toHaveLength(1);
  });
  it('unsubscribes when the screen closes', async () => {
    const s = setup([data()]);
    await act(async () => {});
    s.hook.unmount();
    expect(s.unsub).toHaveBeenCalled();
  });
  it('a different day loads that day without a sound', async () => {
    const api = { boardDay: vi.fn().mockResolvedValueOnce(data(1)).mockResolvedValueOnce(data(7, 8)) };
    const playSound = vi.fn();
    const { rerender } = renderHook(({ day }) => useBoard({ api, day, subscribe: () => () => {}, playSound }), { initialProps: { day: 'a' } });
    await act(async () => {});
    rerender({ day: 'b' });
    await act(async () => {});
    expect(api.boardDay).toHaveBeenLastCalledWith('b');
    expect(playSound).not.toHaveBeenCalled();
  });
});
