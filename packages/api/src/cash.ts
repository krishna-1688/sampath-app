import { RpcError, type RpcPort } from './port';

export interface CashDayRow {
  rider_id: string;
  name: string | null;
  delivered: number;
  open: number;
  upi: number;
  expected_cash: number;
  settled: { received: number; expected: number; difference: number; note: string | null } | null;
}

/** D-037: a rider with orders out. `at` is null while the phone does not share its place; km is the straight line from the shop. */
export interface LiveRider { rider_id: string; name: string | null; phone: string | null; out: number; at: { lat: number; lng: number } | null; seconds_ago: number | null; km: number | null }

export class CashError extends Error {
  constructor(public code: 'already_settled' | 'note_required' | 'bad_amount' | 'not_allowed' | 'unknown', message: string) { super(message); }
}

const n = (v: unknown) => Number(v ?? 0);

/** The owner's cash screen (M12.5): what each rider should hand over for a day, and recording that it was counted. */
export function cashApi(port: RpcPort) {
  return {
    async riderCashDay(day: string): Promise<CashDayRow[]> {
      const rows = await port.rpc<Record<string, unknown>[]>('rider_cash_day', { p_day: day });
      return rows.map((r) => {
        const s = r.settled as Record<string, unknown> | null;
        return {
          rider_id: String(r.rider_id), name: (r.name as string | null) ?? null, delivered: n(r.delivered), open: n(r.open), upi: n(r.upi), expected_cash: n(r.expected_cash),
          settled: s ? { received: n(s.received), expected: n(s.expected), difference: n(s.difference), note: (s.note as string | null) ?? null } : null,
        };
      });
    },
    /** Every rider who is on the road now (owner and billing). */
    async ridersLive(): Promise<LiveRider[]> {
      const rows = await port.rpc<Record<string, unknown>[]>('riders_live', {});
      const some = (v: unknown) => (v == null ? null : Number(v));
      return rows.map((r) => ({ rider_id: String(r.rider_id), name: (r.name as string | null) ?? null, phone: (r.phone as string | null) ?? null, out: n(r.out),
        at: r.lat == null || r.lng == null ? null : { lat: Number(r.lat), lng: Number(r.lng) }, seconds_ago: some(r.seconds_ago), km: some(r.km) }));
    },
    async settle(riderId: string, day: string, received: number, note: string | null): Promise<{ expected: number; received: number; difference: number }> {
      try {
        const r = await port.rpc<Record<string, unknown>>('settle_cash', { p_rider_id: riderId, p_day: day, p_received: received, p_note: note });
        return { expected: n(r.expected), received: n(r.received), difference: n(r.difference) };
      } catch (e) {
        const m = e instanceof RpcError ? e.message : String(e);
        const code = (['already_settled', 'note_required', 'bad_amount', 'not_allowed'] as const).find((c) => m.includes(c)) ?? 'unknown';
        throw new CashError(code, m);
      }
    },
  };
}
