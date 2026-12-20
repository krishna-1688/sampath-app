// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { PickError } from '@sampath/api';
import type { PickLine } from '@sampath/shared';
import { usePick } from './usePick';

afterEach(cleanup);
const line = (id: string, extra: Partial<PickLine> = {}): PickLine => ({ variant_id: id, name_en: id, name_ta: id, size: null, shelf: 'A', qty: 2, picked_qty: null, line_status: 'ok', price: 10, swap_id: null, alternatives: [], ...extra });
const info = { id: 5, status: 'picking' } as never;
const mk = (over: Record<string, unknown> = {}) => {
  const api = {
    order: vi.fn().mockResolvedValue({ order: info, lines: [line('a'), line('b')] }),
    tick: vi.fn().mockResolvedValue(undefined), outOfStock: vi.fn().mockResolvedValue(undefined), undo: vi.fn().mockResolvedValue(undefined),
    start: vi.fn().mockResolvedValue(undefined), done: vi.fn().mockResolvedValue(undefined), ...over,
  };
  let cb: (() => void) | null = null;
  const subscribe = vi.fn((_id: number, f: () => void) => { cb = f; return () => { cb = null; }; });
  const hook = renderHook(() => usePick({ api, subscribe, orderId: 5 }));
  return { api, hook, subscribe, fire: () => cb?.() };
};

describe('usePick', () => {
  it('loads the order and its lines', async () => {
    const { hook } = mk();
    await act(async () => {});
    expect(hook.result.current.lines.map((l) => l.variant_id)).toEqual(['a', 'b']);
    expect(hook.result.current.error).toBeNull();
  });
  it('a load failure is shown and can be retried', async () => {
    const { hook, api } = mk({ order: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ order: info, lines: [line('a')] }) });
    await act(async () => {});
    expect(hook.result.current.error).toBe('load');
    await act(async () => { await hook.result.current.reload(); });
    expect(hook.result.current.error).toBeNull();
    expect(api.order).toHaveBeenCalledTimes(2);
  });
  it('tick sends the full quantity and reloads', async () => {
    const { hook, api } = mk();
    await act(async () => {});
    await act(async () => { await hook.result.current.tick('a'); });
    expect(api.tick).toHaveBeenCalledWith(5, 'a', 2);
    expect(api.order).toHaveBeenCalledTimes(2);
  });
  it('a double tap on Picked sends one call', async () => {
    let release!: () => void;
    const { hook, api } = mk({ tick: vi.fn().mockImplementationOnce(() => new Promise<void>((r) => { release = r; })).mockResolvedValue(undefined) });
    await act(async () => {});
    await act(async () => { void hook.result.current.tick('a'); void hook.result.current.tick('a'); });
    expect(api.tick).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
    await act(async () => { await hook.result.current.tick('a'); });
    expect(api.tick).toHaveBeenCalledTimes(2);
  });
  it('out of stock goes with the chosen swap; undo asks the server to put the line back', async () => {
    const { hook, api } = mk();
    await act(async () => {});
    await act(async () => { await hook.result.current.outOfStock('a', 'v9'); });
    await act(async () => { await hook.result.current.undo('a'); });
    expect(api.outOfStock).toHaveBeenCalledWith(5, 'a', 'v9');
    expect(api.undo).toHaveBeenCalledWith(5, 'a');
  });
  it('swap_required is reported by code so the screen can ask for a swap', async () => {
    const { hook } = mk({ outOfStock: vi.fn().mockRejectedValue(new PickError('swap_required', 'x')) });
    await act(async () => {});
    await act(async () => { await hook.result.current.outOfStock('a', null); });
    expect(hook.result.current.error).toBe('swap_required');
  });
  it('Done picking only works when every line is resolved', async () => {
    const { hook, api } = mk();
    await act(async () => {});
    expect(hook.result.current.canFinish).toBe(false);
    await act(async () => { await hook.result.current.finish(); });
    expect(api.done).not.toHaveBeenCalled();
  });
  it('Done picking sets packed when resolved, and reports finished', async () => {
    const { hook, api } = mk({ order: vi.fn().mockResolvedValue({ order: info, lines: [line('a', { picked_qty: 2 }), line('b', { picked_qty: 0, line_status: 'missing' })] }) });
    await act(async () => {});
    expect(hook.result.current.canFinish).toBe(true);
    await act(async () => { await hook.result.current.finish(); });
    expect(api.done).toHaveBeenCalledWith(5);
    expect(hook.result.current.finished).toBe(true);
  });
  it('an order still placed can be started', async () => {
    const { hook, api } = mk({ order: vi.fn().mockResolvedValue({ order: { id: 5, status: 'placed' }, lines: [line('a')] }) });
    await act(async () => {});
    await act(async () => { await hook.result.current.start(); });
    expect(api.start).toHaveBeenCalledWith(5);
  });
  it('a realtime event reloads; leaving unsubscribes', async () => {
    const { hook, api, fire, subscribe } = mk();
    await act(async () => {});
    expect(subscribe).toHaveBeenCalledWith(5, expect.any(Function));
    await act(async () => { fire(); });
    expect(api.order).toHaveBeenCalledTimes(2);
    hook.unmount();
    expect(() => fire()).not.toThrow();
  });
});
