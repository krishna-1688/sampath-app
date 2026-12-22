import { useEffect, useSyncExternalStore } from 'react';

type Reading = { coords: { latitude: number; longitude: number } };
interface WatchOptions { accuracy: number; timeInterval: number; distanceInterval: number }
interface ServiceOptions extends WatchOptions { foregroundService: { notificationTitle: string; notificationBody: string; killServiceOnDestroy: boolean } }
/** expo-location is passed in so this stays testable. */
export interface SharePort {
  requestForegroundPermissionsAsync: () => Promise<{ granted: boolean }>;
  startLocationUpdatesAsync: (task: string, o: ServiceOptions) => Promise<void>;
  hasStartedLocationUpdatesAsync: (task: string) => Promise<boolean>;
  stopLocationUpdatesAsync: (task: string) => Promise<void>;
  watchPositionAsync: (o: WatchOptions, cb: (p: Reading) => void) => Promise<{ remove: () => void }>;
}

export const SHARE_TASK = 'sampath-rider-location';
/** High accuracy (4), about every 15 seconds. Standing still counts too: the customer sees that the place is fresh. */
const EVERY: WatchOptions = { accuracy: 4, timeInterval: 15_000, distanceInterval: 0 };

export type Sharing = 'off' | 'on' | 'denied' | 'error';
export interface Sharer {
  state: () => Sharing;
  subscribe: (cb: () => void) => () => void;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  onReadings: (r: Reading[]) => Promise<void>;
}

/**
 * D-037: sends the rider's place to the shop while an order is out. The server ends it (`send` gives false after the last delivery).
 * The first choice is Android's location service with a notice on the screen: it goes on while Google Maps is in front and needs no
 * "all the time" permission. A build without it (Expo Go) shares only while this app is open.
 */
export function makeSharer({ port, send, notice }: { port: SharePort; send: (lat: number, lng: number) => Promise<boolean>; notice: () => { title: string; body: string } }): Sharer {
  let state: Sharing = 'off';
  let live = false;
  let sending = false;
  let watch: { remove: () => void } | null = null;
  const listeners = new Set<() => void>();
  const set = (s: Sharing) => { if (s !== state) { state = s; for (const l of listeners) l(); } };

  // One job at a time, so a stop can never overtake a start.
  let last: Promise<void> = Promise.resolve();
  let jobs = 0;
  const job = (f: () => Promise<void>) => { jobs++; return (last = last.then(f, f).finally(() => { jobs--; })); };

  const start = () => job(async () => {
    if (live) return;
    try {
      if (!(await port.requestForegroundPermissionsAsync()).granted) return set('denied');
      live = true;
      const n = notice();
      try {
        await port.startLocationUpdatesAsync(SHARE_TASK, { ...EVERY, foregroundService: { notificationTitle: n.title, notificationBody: n.body, killServiceOnDestroy: true } });
      } catch {
        watch = await port.watchPositionAsync(EVERY, (p) => void onReadings([p]));
      }
      set('on');
    } catch { live = false; set('error'); }
  });

  const stop = () => {
    live = false; // nothing is sent from this moment on
    return job(async () => {
      live = false; // a start that was still waiting for the permission may have set it again
      watch?.remove();
      watch = null;
      try { if (await port.hasStartedLocationUpdatesAsync(SHARE_TASK)) await port.stopLocationUpdatesAsync(SHARE_TASK); } catch { /* the service was never there */ }
      set('off');
    });
  };

  const onReadings = async (r: Reading[]) => {
    const p = r.at(-1);
    // Android can wake the task after the app was restarted, when no run is open: switch that service off.
    if (!live) { if (jobs === 0) void stop(); return; }
    if (!p || sending) return; // a slow network: the next reading is only seconds away
    sending = true;
    let over: boolean;
    try { over = !(await send(p.coords.latitude, p.coords.longitude)); }
    catch (e) { over = /not_allowed|login_required/.test(String((e as Error)?.message)); }
    finally { sending = false; }
    if (over) void stop();
  };

  return { state: () => state, subscribe: (cb) => { listeners.add(cb); return () => void listeners.delete(cb); }, start, stop, onReadings };
}

/** Starts sharing as soon as an order is out; gives the state for the notice on the screen. */
export function useSharing(sharer: Sharer, out: boolean): Sharing {
  useEffect(() => { if (out) void sharer.start(); }, [sharer, out]);
  return useSyncExternalStore(sharer.subscribe, sharer.state, sharer.state);
}
