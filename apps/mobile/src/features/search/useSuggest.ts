import { useEffect, useRef, useState } from 'react';
import type { Suggest } from '@sampath/api';
import { getDiscoveryService } from '../../discoveryService';

export const DEBOUNCE_MS = 250;

/** Live suggestions: waits for typing to pause, and ignores any answer that is no longer the latest question. */
export function useSuggest(query: string) {
  const [data, setData] = useState<Suggest | null>(null);
  const [error, setError] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const id = ++latest.current;
    if (!q) {
      setData(null);
      return;
    }
    const timer = setTimeout(() => {
      const d = getDiscoveryService();
      if (!d) return;
      d.suggest(q)
        .then((r) => {
          if (id === latest.current) {
            setData(r);
            setError(false);
          }
        })
        .catch(() => {
          if (id === latest.current) setError(true);
        });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  return { data, error };
}
