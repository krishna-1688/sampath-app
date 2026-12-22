import { useEffect, useState } from 'react';
import type { Spot } from '@sampath/shared';

type Reading = { coords: { latitude: number; longitude: number } };
/** expo-location is passed in so this stays testable. */
export interface WatchPort {
  requestForegroundPermissionsAsync: () => Promise<{ granted: boolean }>;
  getLastKnownPositionAsync: (o: { maxAge: number }) => Promise<Reading | null>;
  watchPositionAsync: (o: { accuracy: number; distanceInterval: number; timeInterval: number }, cb: (p: Reading) => void) => Promise<{ remove: () => void }>;
}

/** High accuracy (4), a new reading after about 10 m or 5 seconds: enough to see the bike move, light on the battery. */
const WATCH = { accuracy: 4, distanceInterval: 10, timeInterval: 5000 };
/** An older last known place may be where the phone was hours ago. */
const RECENT_MS = 120_000;
const spot = (p: Reading): Spot => ({ lat: p.coords.latitude, lng: p.coords.longitude });

export interface MyPosition { state: 'waiting' | 'on' | 'off'; me: Spot | null }

/** D-036: where the rider is, only while a stop page is open. It stays on the phone; nothing is sent to the shop (OQ-20). */
export function useMyPosition(port: WatchPort): MyPosition {
  const [pos, setPos] = useState<MyPosition>({ state: 'waiting', me: null });
  useEffect(() => {
    let open = true;
    let watch: { remove: () => void } | null = null;
    const start = async () => {
      if (!(await port.requestForegroundPermissionsAsync()).granted) throw new Error('refused');
      if (!open) return;
      // The first reading can take a while; the last known place is shown until then.
      void port.getLastKnownPositionAsync({ maxAge: RECENT_MS }).then((p) => { if (open && p) setPos((now) => (now.me ? now : { state: 'on', me: spot(p) })); }).catch(() => undefined);
      const w = await port.watchPositionAsync(WATCH, (p) => { if (open) setPos({ state: 'on', me: spot(p) }); });
      if (open) watch = w; else w.remove();
    };
    start().catch(() => { if (open) setPos({ state: 'off', me: null }); });
    return () => { open = false; watch?.remove(); };
  }, [port]);
  return pos;
}
