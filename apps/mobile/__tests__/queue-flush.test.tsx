import { act, renderHook } from '@testing-library/react-native';
import { useQueueFlush } from '../src/features/rider/useQueueFlush';
import type { FlushResult } from '../src/lib/offline-queue';

jest.useFakeTimers();

const fakeQueue = (items: string[][]) => {
  let n = 0;
  return {
    flush: jest.fn(async (): Promise<FlushResult> => ({ sent: [], values: {}, rejected: [], late: [], stopped: false })),
    list: jest.fn(async () => (items[Math.min(n++, items.length - 1)] ?? []).map((key) => ({ key, kind: 'record_payment' as const, args: {}, queuedAt: 0 }))),
  };
};

describe('useQueueFlush', () => {
  it('sends what is waiting when the screen opens and reports how many are still queued', async () => {
    const q = fakeQueue([['a', 'b']]);
    const onSent = jest.fn();
    const { result } = await renderHook(() => useQueueFlush(q, { everyMs: 30000, onSent }));
    await act(async () => {});
    expect(q.flush).toHaveBeenCalledTimes(1);
    expect(result.current.waiting).toBe(2);
  });
  it('tries again on a timer and tells the screen when something went out', async () => {
    const q = fakeQueue([['a'], []]);
    q.flush.mockResolvedValueOnce({ sent: [], values: {}, rejected: [], late: [], stopped: true }).mockResolvedValueOnce({ sent: ['a'], values: {}, rejected: [], late: [], stopped: false });
    const onSent = jest.fn();
    const { result } = await renderHook(() => useQueueFlush(q, { everyMs: 30000, onSent }));
    await act(async () => {});
    expect(result.current.waiting).toBe(1);
    expect(onSent).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(30000); });
    expect(q.flush).toHaveBeenCalledTimes(2);
    expect(result.current.waiting).toBe(0);
    expect(onSent).toHaveBeenCalledTimes(1);
  });
  it('stops the timer when the screen closes', async () => {
    const q = fakeQueue([[]]);
    const { unmount } = await renderHook(() => useQueueFlush(q, { everyMs: 30000, onSent: jest.fn() }));
    await act(async () => {});
    await unmount();
    await act(async () => { jest.advanceTimersByTime(90000); });
    expect(q.flush).toHaveBeenCalledTimes(1);
  });
});
