import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlushResult, QueuedAction } from '../../lib/offline-queue';

/** Sends queued rider actions when a screen opens and then every `everyMs` while it stays open. `waiting` is what is still queued;
 *  `refused` is what the server turned down after the rider had left the screen, kept until dismissed. */
export function useQueueFlush(
  queue: { flush(): Promise<FlushResult>; list(): Promise<QueuedAction[]>; refused?(): Promise<QueuedAction[]>; clearRefused?(): Promise<void> },
  { everyMs = 30000, onSent }: { everyMs?: number; onSent: () => void },
) {
  const [waiting, setWaiting] = useState(0);
  const [refused, setRefused] = useState<QueuedAction[]>([]);
  const ref = useRef({ queue, onSent });
  ref.current = { queue, onSent };

  const run = useCallback(async () => {
    const r = await ref.current.queue.flush().catch(() => null);
    setWaiting((await ref.current.queue.list().catch(() => [])).length);
    setRefused((await ref.current.queue.refused?.().catch(() => [])) ?? []);
    if (r && r.sent.length + r.rejected.length > 0) ref.current.onSent();
  }, []);

  const dismissRefused = useCallback(async () => {
    await ref.current.queue.clearRefused?.().catch(() => undefined);
    setRefused([]);
  }, []);

  useEffect(() => {
    void run();
    const id = setInterval(() => void run(), everyMs);
    return () => clearInterval(id);
  }, [run, everyMs]);

  return { waiting, refused, dismissRefused, flushNow: run };
}
