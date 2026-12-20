// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { StaffError } from '@sampath/api';
import type { BoardOrder } from '@sampath/shared';
import { useStaffActions } from './useStaffActions';

afterEach(cleanup);
const order = { id: 7, total: 500, customer_name: 'A' } as BoardOrder;
const mk = (over = {}) => {
  const api = { recordBill: vi.fn().mockResolvedValue(undefined), assignRiders: vi.fn().mockResolvedValue(2), ridersList: vi.fn().mockResolvedValue([{ id: 'r1', name: 'M', phone: null }]), ...over };
  const reload = vi.fn();
  const hook = renderHook(() => useStaffActions({ api, reload, enabled: true, labels: { assigned: (n) => `done ${n}`, assignFailed: 'failed' } }));
  return { api, reload, hook };
};

describe('useStaffActions', () => {
  it('loads the riders once', async () => {
    const { api, hook } = mk();
    await act(async () => {});
    expect(api.ridersList).toHaveBeenCalledTimes(1);
    expect(hook.result.current.riders).toHaveLength(1);
  });
  it('does nothing for roles that cannot act', async () => {
    const api = { recordBill: vi.fn(), assignRiders: vi.fn(), ridersList: vi.fn() };
    const { result } = renderHook(() => useStaffActions({ api, reload: vi.fn(), enabled: false, labels: { assigned: () => '', assignFailed: '' } }));
    await act(async () => {});
    expect(api.ridersList).not.toHaveBeenCalled();
    expect(result.current.enabled).toBe(false);
  });
  it('toggles selection', async () => {
    const { hook } = mk();
    await act(async () => { hook.result.current.toggle(1); hook.result.current.toggle(2); hook.result.current.toggle(1); });
    expect(hook.result.current.selected).toEqual([2]);
  });
  it('assigning sends the selection, clears it, reloads and says how many', async () => {
    const { api, hook, reload } = mk();
    await act(async () => { hook.result.current.toggle(1); hook.result.current.toggle(2); });
    await act(async () => { await hook.result.current.assign('r1'); });
    expect(api.assignRiders).toHaveBeenCalledWith([1, 2], 'r1');
    expect(hook.result.current.selected).toEqual([]);
    expect(hook.result.current.assignNote).toBe('done 2');
    expect(reload).toHaveBeenCalled();
  });
  it('a failed assignment keeps the selection and says so', async () => {
    const { hook } = mk({ assignRiders: vi.fn().mockRejectedValue(new Error('x')) });
    await act(async () => { hook.result.current.toggle(1); });
    await act(async () => { await hook.result.current.assign('r1'); });
    expect(hook.result.current.selected).toEqual([1]);
    expect(hook.result.current.assignNote).toBe('failed');
  });
  it('recording a bill closes the dialog and reloads; a server refusal keeps it open with the code', async () => {
    const { api, hook, reload } = mk();
    await act(async () => { hook.result.current.openBill(order); });
    expect(hook.result.current.billing?.id).toBe(7);
    await act(async () => { await hook.result.current.submitBill('SD-1', 500, null); });
    expect(api.recordBill).toHaveBeenCalledWith(7, 'SD-1', 500, null);
    expect(hook.result.current.billing).toBeNull();
    expect(reload).toHaveBeenCalled();

    api.recordBill.mockRejectedValueOnce(new StaffError('bill_no_taken', 'x', 1031));
    await act(async () => { hook.result.current.openBill(order); });
    await act(async () => { await hook.result.current.submitBill('SD-1', 500, null); });
    expect(hook.result.current.billing?.id).toBe(7);
    expect(hook.result.current.billError).toEqual({ code: 'bill_no_taken', other: 1031 });
  });
  it('sending the bill twice at once records it once', async () => {
    const { api, hook } = mk();
    await act(async () => { hook.result.current.openBill(order); });
    await act(async () => { void hook.result.current.submitBill('A', 5, null); void hook.result.current.submitBill('A', 5, null); });
    expect(api.recordBill).toHaveBeenCalledTimes(1);
  });
});
