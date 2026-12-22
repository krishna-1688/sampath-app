// Delivery slots from the MVP spec. All times are Asia/Kolkata (UTC+05:30, no daylight saving).
//  - Order before 1 PM  -> today 4-7 PM
//  - Order at/after 1 PM -> tomorrow 10 AM-1 PM
//  - Photo-list orders need the shop to pick from a list, so their same-day cutoff is 11 AM.
/** The calendar date in India, "2027-01-04". Not the next slot's date: after the last cut-off that is already tomorrow. */
export const istDate = (d: Date): string => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

export type OrderKind = 'cart' | 'list';
export interface SlotPreview {
  date: string;          // YYYY-MM-DD in IST
  day: 'today' | 'tomorrow';
  start: string;         // "16:00"
  end: string;           // "19:00"
  cutoff: string;        // the cutoff that applied, "13:00" or "11:00"
  minutesToCutoff: number | null; // null when the cutoff for today has passed
}

const IST_OFFSET_MIN = 330;
const istParts = (d: Date) => {
  const t = new Date(d.getTime() + IST_OFFSET_MIN * 60_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
};
const ymd = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m, d));
  return t.toISOString().slice(0, 10); // a pure calendar date built in UTC, so this is safe
};

export function nextSlot(now: Date, kind: OrderKind = 'cart'): SlotPreview {
  const cutoffMin = kind === 'list' ? 11 * 60 : 13 * 60;
  const p = istParts(now);
  const cutoff = kind === 'list' ? '11:00' : '13:00';
  if (p.min < cutoffMin) {
    return { date: ymd(p.y, p.m, p.d), day: 'today', start: '16:00', end: '19:00', cutoff, minutesToCutoff: cutoffMin - p.min };
  }
  return { date: ymd(p.y, p.m, p.d + 1), day: 'tomorrow', start: '10:00', end: '13:00', cutoff, minutesToCutoff: null };
}

/** "4–7 PM" style label. */
export function slotLabel(s: Pick<SlotPreview, 'start' | 'end'>): string {
  const h = (t: string) => { const n = Number(t.slice(0, 2)); return { n: ((n + 11) % 12) + 1, pm: n >= 12 }; };
  const a = h(s.start), b = h(s.end);
  return a.pm === b.pm ? `${a.n}–${b.n} ${b.pm ? 'PM' : 'AM'}` : `${a.n} ${a.pm ? 'PM' : 'AM'}–${b.n} ${b.pm ? 'PM' : 'AM'}`;
}
