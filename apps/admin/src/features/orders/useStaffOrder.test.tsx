// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { StatusError } from '@sampath/api';
import { useStaffOrder } from './useStaffOrder';

afterEach(cleanup);
const mk = (over: Record<string, unknown> = {}) => {
  const api = { orderDetail: vi.fn().mockResolvedValue({ order: { id: 5 } }), setStatus: vi.fn().mockResolvedValue('picking'), ...over };
  let fire: () => void = () => {};
  const subscribe = vi.fn((f: () => void) => { fire = f; return () => {}; });
  const hook = renderHook(() => useStaffOrder({ api: api as never, orderId: 5, subscribe }));
  return { api, hook, subscribe, fire: () => fire() };
};

describe('useStaffOrder', () => {
  it('loads the order and reloads on a live change', async () => {
    const { hook, api, fire } = mk();
    await act(async () => {});
    expect(hook.result.current.data).toEqual({ order: { id: 5 } });
    await act(async () => { fire(); });
    expect(api.orderDetail).toHaveBeenCalledTimes(2);
  });
  it('a load failure is reported and can be retried', async () => {
    const { hook } = mk({ orderDetail: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ order: { id: 5 } }) });
    await act(async () => {});
    expect(hook.result.current.error).toBe('load');
    await act(async () => { await hook.result.current.reload(); });
    expect(hook.result.current.error).toBeNull();
  });
  it('a status change sends the reason and reloads; double taps send once', async () => {
    let release!: () => void;
    const { hook, api } = mk({ setStatus: vi.fn().mockImplementationOnce(() => new Promise((r) => { release = () => r('cancelled'); })).mockResolvedValue('x') });
    await act(async () => {});
    await act(async () => { void hook.result.current.setStatus('cancelled', 'why'); void hook.result.current.setStatus('cancelled', 'why'); });
    expect(api.setStatus).toHaveBeenCalledTimes(1);
    expect(api.setStatus).toHaveBeenCalledWith(5, 'cancelled', 'why');
    await act(async () => { release(); });
    expect(api.orderDetail).toHaveBeenCalledTimes(2);
  });
  it('a refused change shows its code and still reloads', async () => {
    const { hook, api } = mk({ setStatus: vi.fn().mockRejectedValue(new StatusError('invalid_transition', 'x')) });
    await act(async () => {});
    await act(async () => { await hook.result.current.setStatus('picking'); });
    expect(hook.result.current.error).toBe('invalid_transition');
    expect(api.orderDetail).toHaveBeenCalledTimes(2);
  });
});
