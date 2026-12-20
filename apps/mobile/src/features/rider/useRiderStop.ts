import { useCallback, useEffect, useRef, useState } from 'react';
import type { FailReason, RiderStop, StopItem } from '@sampath/shared';

export interface RiderStopApi {
  stop(orderId: number): Promise<{ order: RiderStop; items: StopItem[] }>;
  failDelivery(orderId: number, reason: FailReason): Promise<{ status: string; codBlocked: boolean }>;
}
export type FailOutcome = { status: string; codBlocked: boolean };

/** One door. A reason must be chosen before "can't deliver" can be sent, and it is sent once. */
export function useRiderStop({ api, orderId }: { api: RiderStopApi; orderId: number }) {
  const [stop, setStop] = useState<{ order: RiderStop; items: StopItem[] } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reason, setReason] = useState<FailReason | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [outcome, setOutcome] = useState<FailOutcome | null>(null);
  const busy = useRef(false);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    let live = true;
    apiRef.current.stop(orderId).then((s) => live && setStop(s), () => live && setLoadError(true));
    return () => { live = false; };
  }, [orderId]);

  const pickReason = useCallback((r: FailReason) => { setReason(r); setSendError(false); }, []);

  const confirmFail = useCallback(async () => {
    if (!reason || busy.current) return;
    busy.current = true;
    setSending(true);
    setSendError(false);
    try { setOutcome(await apiRef.current.failDelivery(orderId, reason)); }
    catch { setSendError(true); }
    finally { busy.current = false; setSending(false); }
  }, [reason, orderId]);

  return { stop, loadError, reason, sending, sendError, outcome, pickReason, confirmFail };
}
