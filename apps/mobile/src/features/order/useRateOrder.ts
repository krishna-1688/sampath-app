import { useCallback, useRef, useState } from 'react';
import { RATE_MAX_COMMENT } from './RateView';

type State = 'idle' | 'sending' | 'sent' | 'error' | 'too_long';

export function useRateOrder({ api, orderId }: { api: { rateOrder: (id: number, stars: number, tags: string[], comment: string | null) => Promise<unknown> }; orderId: number }) {
  const [stars, setStars] = useState(4); // design 19 opens on 4
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<State>('idle');
  const busy = useRef(false);

  const toggleTag = useCallback((k: string) => setTags((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k])), []);
  const send = useCallback(async () => {
    if (busy.current) return;
    const c = comment.trim();
    if (c.length > RATE_MAX_COMMENT) { setState('too_long'); return; }
    busy.current = true;
    setState('sending');
    try { await api.rateOrder(orderId, stars, tags, c === '' ? null : c); setState('sent'); }
    catch { setState('error'); }
    finally { busy.current = false; }
  }, [api, orderId, stars, tags, comment]);
  return { stars, tags, comment, state, setStars, toggleTag, setComment, send };
}
