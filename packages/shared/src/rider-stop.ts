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

/** Google Maps directions to the pin the customer set. No pin, no link. */
export function navigateUrl(lat: number | null, lng: number | null): string | null {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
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
