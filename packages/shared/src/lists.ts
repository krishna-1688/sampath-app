// List photo orders: numbers from the spec (the same values live in the settings table; the server decides, these only warn early).
export const LIST_MIN = 500;
export const LIST_FREE_DELIVERY_FROM = 1500;
export const LIST_TWO_PLACES_OVER = 40;

export const waitingMinutes = (sentAt: string, now: Date): number => Math.max(0, Math.floor((now.getTime() - new Date(sentAt).getTime()) / 60_000));

/** Oldest first; ties by order id. */
export const sortWaiting = <T extends { created_at: string; order_id: number }>(q: readonly T[]): T[] =>
  [...q].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime() || a.order_id - b.order_id);

export const rotate = (deg: number): number => (deg + 90) % 360;

/** "1,283" and " 450.50 " parse; zero, negatives, junk and more than 2 decimals do not. */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

export const listChecks = (amount: number, items: number) => ({
  belowMin: amount < LIST_MIN,
  freeDelivery: amount >= LIST_FREE_DELIVERY_FROM,
  twoPlaces: items > LIST_TWO_PLACES_OVER,
});
