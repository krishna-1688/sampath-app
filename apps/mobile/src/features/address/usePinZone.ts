import { useEffect, useRef, useState } from 'react';
import type { PinZone } from '@sampath/api';

export const PIN_IDLE_MS = 500;
type State = 'loading' | 'ok' | 'outside' | 'error';

/** Asks the server for the zone and fee once the map has been still for 500 ms. Stale answers are dropped. No pin yet: nothing is asked. */
export function usePinZone({ api, lat, lng }: { api: { zoneForPin: (lat: number, lng: number) => Promise<PinZone> }; lat: number | null; lng: number | null }) {
  const [state, setState] = useState<State>('loading');
  const [zone, setZone] = useState<Extract<PinZone, { status: 'ok' }> | null>(null);
  const seq = useRef(0);
  const apiRef = useRef(api);
  apiRef.current = api; // a new api object must not restart the 500 ms wait
  useEffect(() => {
    const mine = ++seq.current;
    setState('loading');
    setZone(null);
    if (lat === null || lng === null) return;
    const timer = setTimeout(() => {
      apiRef.current.zoneForPin(lat, lng).then(
        (r) => {
          if (mine !== seq.current) return;
          if (r.status === 'ok') { setZone(r); setState('ok'); } else setState('outside');
        },
        () => { if (mine === seq.current) setState('error'); },
      );
    }, PIN_IDLE_MS);
    return () => clearTimeout(timer);
  }, [lat, lng]);
  return { state, zone };
}
