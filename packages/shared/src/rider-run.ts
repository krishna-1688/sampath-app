export type RunStatus = 'billed' | 'out' | 'delivered' | 'returned';

export interface RunStop {
  order_id: number;
  status: RunStatus;
  village: string | null;
  landmark: string | null;
  /** Distance from the shop, from the saved address. */
  km: number | null;
  /** Final bill when billed, else the estimate. */
  total: number;
  pay_mode: string | null;
  paid_upi: number;
  paid_cash: number;
  name: string | null;
  phone: string | null;
}

export interface RiderRun {
  orders: RunStop[];
  delivered: number;
  collected: number;
  to_collect: number;
}

const isOpen = (s: RunStop) => s.status === 'billed' || s.status === 'out';

/** Stops still to do, in the order the server sent them (nearest first). */
export const openStops = (stops: RunStop[]): RunStop[] => stops.filter(isOpen);

export const nextStop = (stops: RunStop[]): RunStop | null => stops.find(isOpen) ?? null;

/** End run needs a run and nothing left open: every stop is delivered or returned. */
export const canEndRun = (stops: RunStop[]): boolean => stops.length > 0 && openStops(stops).length === 0;

/** A crate counts as loaded once its order is out (or already finished). OQ-16: per-order tick plus an "all loaded" shortcut. */
export function crateCount(stops: RunStop[]): { loaded: number; total: number; all: boolean } {
  const loaded = stops.filter((s) => s.status !== 'billed').length;
  return { loaded, total: stops.length, all: stops.length > 0 && loaded === stops.length };
}

export const totalKm = (stops: RunStop[]): number => Math.round(stops.reduce((n, s) => n + (s.km ?? 0), 0) * 10) / 10;

/** "0.8": a distance for people. Never "0" for a house that is a few steps away. */
export const kmText = (km: number): string => String(km > 0 ? Math.max(0.1, Math.round(km * 10) / 10) : 0);
