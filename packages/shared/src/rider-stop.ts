/** Why a delivery failed: the three buttons on design R2. The server accepts only these. */
export const FAIL_REASONS = ['not_home', 'refused', 'wrong_address'] as const;
export type FailReason = (typeof FAIL_REASONS)[number];

export interface StopItem { name_ta: string; name_en: string; size: string | null; qty: number; swapped: boolean }

export interface RiderStop {
  id: number;
  status: string;
  total: number;
  pay_mode: string | null;
  paid_upi: number;
  paid_cash: number;
  name: string | null;
  phone: string | null;
  alt_phone: string | null;
  village: string | null;
  landmark: string | null;
  lat: number | null;
  lng: number | null;
  km: number | null;
  /** How many times this order has already come back undelivered. */
  tries: number;
}

const digits = (phone: string | null | undefined) => (phone ?? '').replace(/[^\d+]/g, '');

export interface Spot { lat: number; lng: number }

const hasPin = (lat: number | null, lng: number | null) => lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng);

/** D-036: the Google Maps app starts guiding to the pin at once, on two-wheeler roads (Android). No pin, no link. */
export const navigateAppUrl = (lat: number | null, lng: number | null): string | null => (hasPin(lat, lng) ? `google.navigation:q=${lat},${lng}&mode=l` : null);

/** The same as a web link, for a phone without the Google Maps app. */
export const navigateUrl = (lat: number | null, lng: number | null): string | null =>
  hasPin(lat, lng) ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=two-wheeler&dir_action=navigate` : null;

/** Straight line between two spots, in km. The road is longer. */
export function distanceKm(a: Spot, b: Spot): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "230 m" near the house, "2.3 km" further away; never "0 m". */
export function distanceParts(km: number): { unit: 'm' | 'km'; n: string } {
  const m = Math.max(10, Math.round(km * 100) * 10);
  return m < 1000 ? { unit: 'm', n: String(m) } : { unit: 'km', n: String(Math.round(km * 10) / 10) };
}

export function callUrl(phone: string | null | undefined): string | null {
  const n = digits(phone);
  return n ? `tel:${n}` : null;
}

export function smsUrl(phone: string | null | undefined, body: string): string | null {
  const n = digits(phone);
  return n ? `sms:${n}?body=${encodeURIComponent(body)}` : null;
}

/** The pay type shown at the door: UPI only when the order says so, else cash. */
export const payLabel = (mode: string | null): 'upi' | 'cash' => (mode === 'upi' ? 'upi' : 'cash');
