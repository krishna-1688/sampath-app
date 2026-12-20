import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoardOrder } from '@sampath/shared';

export interface BoardSlot { part: 'morning' | 'evening'; capacity: number; booked: number; closed: boolean }
export interface BoardData { orders: BoardOrder[]; slots: BoardSlot[]; lists_waiting: { count: number; oldest_at: string | null } }

/** The Today board. Any realtime event, and any reconnect, reloads the whole day, so no card can be missed. A new order id beeps once. */
export function useBoard({ api, day, subscribe, playSound }: {
  api: { boardDay: (day: string) => Promise<BoardData> };
  day: string;
  subscribe: (onChange: () => void) => () => void;
  playSound: () => void;
}) {
  const [data, setData] = useState<BoardData | null>(null);
  const [error, setError] = useState(false);
  const seen = useRef<Set<number> | null>(null);
  const ref = useRef({ api, day, playSound });
  ref.current = { api, day, playSound };

  const load = useCallback(async () => {
    try {
      const d = await ref.current.api.boardDay(ref.current.day);
      const ids = new Set(d.orders.map((o) => o.id));
      if (seen.current && d.orders.some((o) => !seen.current!.has(o.id))) ref.current.playSound();
      seen.current = ids;
      setData(d);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    seen.current = null; // a new day starts quiet
    void load();
  }, [day, load]);

  useEffect(() => subscribe(() => void load()), [subscribe, load]);

  return { data, error, reload: load };
}
