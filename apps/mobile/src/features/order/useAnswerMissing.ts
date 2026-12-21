import { useCallback, useRef, useState } from 'react';

type Choice = 'similar' | 'remove';

/** The customer's answer for a "call me first" line. One call per line at a time; the order reloads after, so the line shows the true state. */
export function useAnswerMissing({ api, orderId, reload, labels }: {
  api: { answerMissing: (orderId: number, variantId: string, choice: Choice) => Promise<{ status: string }> };
  orderId: number;
  reload: () => void | Promise<void>;
  labels: { alreadyDecided: string; error: string };
}) {
  const [answering, setAnswering] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const locks = useRef(new Set<string>());
  const apiRef = useRef({ api, reload, labels });
  apiRef.current = { api, reload, labels };

  const answer = useCallback(async (variantId: string, choice: Choice) => {
    if (locks.current.has(variantId)) return;
    locks.current.add(variantId);
    setAnswering([...locks.current]);
    setNote(null);
    try {
      const r = await apiRef.current.api.answerMissing(orderId, variantId, choice);
      if (r.status === 'already_resolved') setNote(apiRef.current.labels.alreadyDecided);
    } catch {
      setNote(apiRef.current.labels.error);
    } finally {
      locks.current.delete(variantId);
      setAnswering([...locks.current]);
    }
    await apiRef.current.reload();
  }, [orderId]);

  return { answer, answering, note };
}
