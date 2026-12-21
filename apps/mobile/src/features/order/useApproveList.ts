import { useCallback, useRef, useState } from 'react';

/** The customer approves a priced list (design 22). One approval at a time; the order reloads after, so the screen shows the true state. */
export function useApproveList({ api, orderId, reload, labels }: {
  api: { approve: (orderId: number) => Promise<{ status: 'placed'; repeat: boolean }> };
  orderId: number;
  reload: () => void | Promise<void>;
  labels: { error: string; approved: string };
}) {
  const [approving, setApproving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const lock = useRef(false);
  const ref = useRef({ api, reload, labels });
  ref.current = { api, reload, labels };

  const approve = useCallback(async () => {
    if (lock.current) return;
    lock.current = true;
    setApproving(true);
    setNote(null);
    try {
      await ref.current.api.approve(orderId);
      setNote(ref.current.labels.approved);
    } catch {
      setNote(ref.current.labels.error);
    } finally {
      lock.current = false;
      setApproving(false);
    }
    await ref.current.reload();
  }, [orderId]);

  return { approve, approving, note };
}
