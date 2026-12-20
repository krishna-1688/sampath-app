// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { StockError } from '@sampath/api';
import { useStock } from './useStock';

afterEach(cleanup);
const mk = (over: Record<string, unknown> = {}) => {
  const api = { overview: vi.fn().mockResolvedValue([{ variant_id: 'a' }]), stockIn: vi.fn().mockResolvedValue(1), count: vi.fn().mockResolvedValue(1), ...over };
  const hook = renderHook(() => useStock({ api: api as never, savedLabel: 'saved' }));
  return { api, hook };
};

describe('useStock', () => {
  it('loads the overview', async () => {
    const { hook } = mk();
    await act(async () => {});
    expect(hook.result.current.rows).toHaveLength(1);
  });
  it('a load failure shows load and can be retried', async () => {
    const { hook, api } = mk({ overview: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([]) });
    await act(async () => {});
    expect(hook.result.current.error).toBe('load');
    await act(async () => { await hook.result.current.reload(); });
    expect(hook.result.current.error).toBeNull();
    expect(api.overview).toHaveBeenCalledTimes(2);
  });
  it('stock in sends the quantity, says saved and reloads', async () => {
    const { hook, api } = mk();
    await act(async () => {});
    await act(async () => { await hook.result.current.stockIn('a', 5); });
    expect(api.stockIn).toHaveBeenCalledWith('a', 5);
    expect(hook.result.current.note).toBe('saved');
    expect(api.overview).toHaveBeenCalledTimes(2);
  });
  it('a count sends the figure', async () => {
    const { hook, api } = mk();
    await act(async () => {});
    await act(async () => { await hook.result.current.count('a', 0); });
    expect(api.count).toHaveBeenCalledWith('a', 0);
  });
  it('a refusal shows its code and no saved note; double taps send once', async () => {
    let release!: () => void;
    const { hook, api } = mk({ stockIn: vi.fn().mockImplementationOnce(() => new Promise((r) => { release = () => r(1); })).mockRejectedValue(new StockError('bad_qty', 'x')) });
    await act(async () => {});
    await act(async () => { void hook.result.current.stockIn('a', 1); void hook.result.current.stockIn('a', 1); });
    expect(api.stockIn).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
    await act(async () => { await hook.result.current.stockIn('a', 1); });
    expect(hook.result.current.error).toBe('bad_qty');
    expect(hook.result.current.note).toBeNull();
  });
});
