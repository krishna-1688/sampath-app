// D-025: one foreground reading for "Use my location". expo-location is passed in so this stays testable.
export interface LocationPort {
  requestForegroundPermissionsAsync: () => Promise<{ granted: boolean }>;
  getCurrentPositionAsync: (o?: { accuracy?: number }) => Promise<{ coords: { latitude: number; longitude: number } }>;
  reverseGeocodeAsync: (p: { latitude: number; longitude: number }) => Promise<{ street?: string | null; district?: string | null; subregion?: string | null; city?: string | null; name?: string | null }[]>;
}

export type LocateResult = { status: 'ok'; lat: number; lng: number; place: string | null } | { status: 'denied' } | { status: 'error' };

/** Balanced accuracy (3) is enough for a house pin and quick on cheap phones. */
const BALANCED = 3;

export async function locate(port: LocationPort, setPin: (lat: number, lng: number) => void): Promise<LocateResult> {
  let granted: boolean;
  try { granted = (await port.requestForegroundPermissionsAsync()).granted; } catch { return { status: 'error' }; }
  if (!granted) return { status: 'denied' };
  let lat: number, lng: number;
  try {
    const pos = await port.getCurrentPositionAsync({ accuracy: BALANCED });
    lat = pos.coords.latitude; lng = pos.coords.longitude;
  } catch { return { status: 'error' }; }
  setPin(lat, lng);
  let place: string | null = null;
  try {
    const g = (await port.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
    if (g) place = [g.street, g.district ?? g.subregion ?? g.city].filter(Boolean).join(', ') || null;
  } catch { place = null; }
  return { status: 'ok', lat, lng, place };
}
