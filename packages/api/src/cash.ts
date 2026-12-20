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
