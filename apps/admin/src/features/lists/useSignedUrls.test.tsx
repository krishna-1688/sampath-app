// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useSignedUrls } from './useSignedUrls';

afterEach(cleanup);
describe('useSignedUrls', () => {
  it('signs each path once and gives back a lookup; unknown or failed paths give an empty address', async () => {
    const sign = vi.fn(async (p: string) => { if (p === 'bad') throw new Error('x'); return `s:${p}`; });
    const h = renderHook(({ p }) => useSignedUrls(p, sign), { initialProps: { p: ['a', 'bad'] } });
    await act(async () => {});
    expect(h.result.current('a')).toBe('s:a');
    expect(h.result.current('bad')).toBe('');
    expect(h.result.current('zzz')).toBe('');
    h.rerender({ p: ['a', 'bad'] });
    await act(async () => {});
    expect(sign).toHaveBeenCalledTimes(2);
  });
  it('without a signer every address is empty', async () => {
    const h = renderHook(() => useSignedUrls(['a'], null));
    await act(async () => {});
    expect(h.result.current('a')).toBe('');
  });
});
