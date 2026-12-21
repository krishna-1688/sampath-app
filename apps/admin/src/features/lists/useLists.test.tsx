// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { ListError } from '@sampath/api';
import { useListQueue, useListDetail } from './useLists';

afterEach(cleanup);
const L = (id: number) => ({ order_id: id, photos: [`u/${id}/1.jpg`, `u/${id}/2.jpg`] });

describe('useListQueue', () => {
  it('loads, reloads on a live change, and reports a failure', async () => {
    let fire: () => void = () => {};
    const api = { queue: vi.fn().mockResolvedValueOnce([L(1)]).mockResolvedValueOnce([L(1), L(2)]).mockRejectedValueOnce(new Error('x')) };
    const h = renderHook(() => useListQueue({ api: api as never, subscribe: (f) => { fire = f; return () => {}; } }));
    await act(async () => {});
    expect(h.result.current.lists).toHaveLength(1);
    await act(async () => { fire(); });
    expect(h.result.current.lists).toHaveLength(2);
    await act(async () => { fire(); });
    expect(h.result.current.error).toBe('load');
  });
});

describe('useListDetail', () => {
  const mk = (over: Record<string, unknown> = {}) => {
    const api = { queue: vi.fn().mockResolvedValue([L(5)]), price: vi.fn().mockResolvedValue({ status: 'priced', fee: 0, places: 1 }), ...over };
    const sign = vi.fn(async (p: string) => `signed:${p}`);
    const h = renderHook(() => useListDetail({ api: api as never, orderId: 5, sign }));
    return { api, sign, h };
  };
  it('finds the list in the queue and signs each photo in page order', async () => {
    const { h, sign } = mk();
    await act(async () => {});
    expect(h.result.current.list?.order_id).toBe(5);
    expect(h.result.current.urls).toEqual(['signed:u/5/1.jpg', 'signed:u/5/2.jpg']);
    expect(sign).toHaveBeenCalledTimes(2);
  });
  it('a photo that cannot be signed shows as empty, the others still load', async () => {
    const api = { queue: vi.fn().mockResolvedValue([L(5)]), price: vi.fn() };
    const sign = vi.fn(async (p: string) => { if (p.endsWith('1.jpg')) throw new Error('x'); return `s:${p}`; });
    const h = renderHook(() => useListDetail({ api: api as never, orderId: 5, sign }));
    await act(async () => {});
    expect(h.result.current.urls).toEqual(['', 's:u/5/2.jpg']);
  });
  it('a list that is no longer waiting is reported', async () => {
    const { h } = mk({ queue: vi.fn().mockResolvedValue([L(9)]) });
    await act(async () => {});
    expect(h.result.current.list).toBeNull();
    expect(h.result.current.error).toBe('gone');
  });
  it('sending prices the list once and reports the result', async () => {
    let release!: () => void;
    const { h, api } = mk({ price: vi.fn().mockImplementationOnce(() => new Promise((r) => { release = () => r({ status: 'priced', fee: 40, places: 1 }); })) });
    await act(async () => {});
    const bill = { billNo: 'L-1', amount: 800, itemCount: 20, note: null, sendAnyway: false };
    await act(async () => { void h.result.current.send(bill); void h.result.current.send(bill); });
    expect(api.price).toHaveBeenCalledTimes(1);
    expect(api.price).toHaveBeenCalledWith({ orderId: 5, ...bill });
    await act(async () => { release(); });
    expect(h.result.current.done).toEqual({ status: 'priced', fee: 40, places: 1 });
  });
  it('a refusal keeps its code and detail and lets the staff try again', async () => {
    const { h } = mk({ price: vi.fn().mockRejectedValueOnce(new ListError('bill_no_taken', 'x', '1042')).mockResolvedValue({ status: 'priced', fee: 0, places: 1 }) });
    await act(async () => {});
    const bill = { billNo: 'L-1', amount: 800, itemCount: 20, note: null, sendAnyway: false };
    await act(async () => { await h.result.current.send(bill); });
    expect(h.result.current.error).toBe('bill_no_taken');
    expect(h.result.current.errorDetail).toBe('1042');
    expect(h.result.current.done).toBeNull();
    await act(async () => { await h.result.current.send(bill); });
    expect(h.result.current.done?.status).toBe('priced');
    expect(h.result.current.error).toBeNull();
  });
});
