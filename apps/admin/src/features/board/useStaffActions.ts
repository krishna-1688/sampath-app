import { useCallback, useEffect, useRef, useState } from 'react';
import { StaffError, type RiderOption } from '@sampath/api';
import type { BoardOrder } from '@sampath/shared';

interface Api {
  recordBill(orderId: number, billNo: string, amount: number, note: string | null): Promise<void>;
  assignRiders(orderIds: number[], riderId: string): Promise<number>;
  ridersList(): Promise<RiderOption[]>;
}

/** Billing and owner actions on the board: pick billed cards and assign a rider, record a bill. Everything reloads the board after. */
export function useStaffActions({ api, reload, enabled, day, labels }: { api: Api; reload: () => void; enabled: boolean; /** The day on the board; another day starts with nothing selected. */ day?: string; labels: { assigned: (n: number) => string; assignFailed: string } }) {
  const [riders, setRiders] = useState<RiderOption[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [assignNote, setAssignNote] = useState<string | null>(null);
  const [billing, setBilling] = useState<BoardOrder | null>(null);
  const [billError, setBillError] = useState<{ code: string; other?: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const ref = useRef({ api, reload, labels });
  ref.current = { api, reload, labels };

  useEffect(() => {
    if (!enabled) return;
    ref.current.api.ridersList().then(setRiders, () => setRiders([]));
  }, [enabled]);

  useEffect(() => { setSelected([]); setAssignNote(null); }, [day]);

  const toggle = useCallback((id: number) => { setAssignNote(null); setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); }, []);

  const assign = useCallback(async (riderId: string) => {
    try {
      const n = await ref.current.api.assignRiders(selected, riderId);
      setSelected([]);
      setAssignNote(ref.current.labels.assigned(n));
      ref.current.reload();
    } catch {
      setAssignNote(ref.current.labels.assignFailed);
    }
  }, [selected]);

  const openBill = useCallback((o: BoardOrder) => { setBillError(null); setBilling(o); }, []);
  const closeBill = useCallback(() => setBilling(null), []);

  const submitBill = useCallback(async (billNo: string, amount: number, note: string | null) => {
    if (!billing || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await ref.current.api.recordBill(billing.id, billNo, amount, note);
      setBilling(null);
      setBillError(null);
      ref.current.reload();
    } catch (e) {
      setBillError(e instanceof StaffError ? { code: e.code, other: e.other } : { code: 'unknown' });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [billing]);

  return { enabled, riders, selected, assignNote, billing, billError, busy, toggle, assign, openBill, closeBill, submitBill };
}
