import { useCallback, useRef, useState } from 'react';
import { validatePayment } from '@sampath/shared';
import type { QueuedAction, SubmitResult } from '../../lib/offline-queue';

export type PayResult = 'sent' | 'queued' | 'rejected' | null;
type PayError = 'bad_amount' | 'overpaid' | 'reason_required' | 'nothing_paid' | null;

/** Taking money at the door. The key is per order, so pressing twice or replaying from the queue records one payment. */
export function usePay({ orderId, due, submit }: { orderId: number; due: number; submit: (a: Omit<QueuedAction, 'queuedAt'>) => Promise<SubmitResult> }) {
  const [upi, setUpi] = useState('');
  const [cash, setCash] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<PayError>(null);
  const [result, setResult] = useState<PayResult>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const send = useCallback(async (u: number, c: number, why?: string) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await submit({ key: `pay-${orderId}`, kind: 'record_payment', args: { orderId, upi: u, cash: c, reason: why } });
      setResult(r.state);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [orderId, submit]);

  const payFull = useCallback((how: 'upi' | 'cash') => send(how === 'upi' ? due : 0, how === 'cash' ? due : 0), [due, send]);

  const payCustom = useCallback(async () => {
    const u = upi.trim() === '' ? 0 : Number(upi);
    const c = cash.trim() === '' ? 0 : Number(cash);
    const v = validatePayment(due, u, c, reason);
    if (!v.ok) { setError(v.error); return; }
    setError(null);
    await send(u, c, reason.trim() === '' ? undefined : reason.trim());
  }, [upi, cash, reason, due, send]);

  return { upi, cash, reason, setUpi, setCash, setReason, error, result, busy, payFull, payCustom };
}
