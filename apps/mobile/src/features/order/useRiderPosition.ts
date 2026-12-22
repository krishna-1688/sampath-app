import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { RiderPosition } from '@sampath/api';

/** How often the customer's phone asks; the rider's phone sends about as often. */
const EVERY_MS = 15_000;

/** D-037: where the rider is, while the order is out and this page is open in front. Null: nothing to show. */
export function useRiderPosition({ api, orderId, active }: { api: { riderPosition: (id: number) => Promise<RiderPosition | null> }; orderId: number; active: boolean }): RiderPosition | null {
  const [seen, setSeen] = useState<{ pos: RiderPosition; at: number } | null>(null);
  const [now, setNow] = useState(0);
  const ref = useRef(api);
  ref.current = api;
  useEffect(() => {
    if (!active) return;
    let open = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const ask = async () => {
      try {
        const pos = await ref.current.riderPosition(orderId);
        if (open) setSeen(pos && { pos, at: Date.now() });
      } catch { /* no network: the last place stays, and its age grows */ }
      if (open) setNow(Date.now());
    };
    const go = () => { clearInterval(timer); void ask(); timer = setInterval(() => void ask(), EVERY_MS); };
    go();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') go(); else clearInterval(timer); });
    return () => { open = false; clearInterval(timer); sub.remove(); setSeen(null); };
  }, [active, orderId]);
  return active && seen ? { ...seen.pos, secondsAgo: seen.pos.secondsAgo + Math.max(0, Math.round((now - seen.at) / 1000)) } : null;
}
