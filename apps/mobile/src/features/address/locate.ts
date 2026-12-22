// D-025: one foreground reading for "Use my location". expo-location is passed in so this stays testable.
export interface LocationPort {
  requestForegroundPermissionsAsync: () => Promise<{ granted: boolean }>;
  getCurrentPositionAsync: (o?: { accuracy?: number }) => Promise<{ coords: { latitude: number; longitude: number } }>;
  getLastKnownPositionAsync?: () => Promise<{ coords: { latitude: number; longitude: number } } | null>;
  reverseGeocodeAsync: (p: { latitude: number; longitude: number }) => Promise<{ street?: string | null; district?: string | null; subregion?: string | null; city?: string | null; name?: string | null }[]>;
}

export type LocateResult = { status: 'ok'; lat: number; lng: number; place: string | null } | { status: 'denied' } | { status: 'error' };

/** Balanced accuracy (3) is enough for a house pin and quick on cheap phones. */
const BALANCED = 3;
/** Indoors a phone may never answer. After this wait its last known position is used, or the customer moves the map. */
export const LOCATE_WAIT_MS = 10_000;

/** "Amman Kovil Street, Melur" for a spot; null when the phone cannot say. */
export async function placeName(port: Pick<LocationPort, 'reverseGeocodeAsync'>, lat: number, lng: number): Promise<string | null> {
  try {
    const g = (await port.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
    const street = /^unnamed/i.test(g?.street ?? '') ? null : g?.street;
    return g ? [street, g.district ?? g.subregion ?? g.city].filter(Boolean).join(', ') || null : null;
  } catch { return null; }
}

export async function locate(port: LocationPort, setPin: (lat: number, lng: number) => void): Promise<LocateResult> {
  let granted: boolean;
  try { granted = (await port.requestForegroundPermissionsAsync()).granted; } catch { return { status: 'error' }; }
  if (!granted) return { status: 'denied' };
  let lat: number, lng: number;
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((done) => { timer = setTimeout(() => done(null), LOCATE_WAIT_MS); });
    const now = await Promise.race([port.getCurrentPositionAsync({ accuracy: BALANCED }), late]).finally(() => clearTimeout(timer));
    const pos = now ?? (await port.getLastKnownPositionAsync?.()) ?? null;
    if (!pos) return { status: 'error' };
    lat = pos.coords.latitude; lng = pos.coords.longitude;
  } catch { return { status: 'error' }; }
  setPin(lat, lng);
  return { status: 'ok', lat, lng, place: await placeName(port, lat, lng) };
}
