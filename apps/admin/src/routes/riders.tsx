import { useState } from 'react';
import { fromPaise, rupees, t, toPaise, type Lang } from '@sampath/shared';

export interface CashRow {
  rider_id: string;
  name: string | null;
  delivered: number;
  open: number;
  upi: number;
  expected_cash: number;
  settled: { received: number; expected: number; difference: number; note: string | null } | null;
}
export interface RidersPageProps {
  lang: Lang;
  day: string;
  /** null: not known yet (loading, or the load failed). */
  rows: CashRow[] | null;
  /** 'load', a code from settle_cash (already_settled, note_required, ...) or null. */
  error: string | null;
  onDay: (day: string) => void;
  onSettle: (riderId: string, received: number, note: string | null) => void;
}

const money = (n: number) => (n < 0 ? `−${rupees(-n)}` : rupees(n));

function Row({ row, lang, onSettle }: { row: CashRow; lang: Lang; onSettle: RidersPageProps['onSettle'] }) {
  const s = t(lang).admin.ridersPage;
  const who = row.name ?? row.rider_id;
  const [received, setReceived] = useState(String(row.expected_cash));
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const n = Number(received);
  const valid = received.trim() !== '' && Number.isFinite(n) && n >= 0 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
  const diff = valid ? fromPaise(toPaise(n) - toPaise(row.expected_cash)) : 0;
  const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen disabled:opacity-40';

  return (
    <tr>
      <td>{who}</td>
      <td>{row.delivered}</td>
      <td>{row.open > 0 ? <span className="text-kumkum">{row.open}</span> : 0}</td>
      <td>{rupees(row.upi)}</td>
      <td>{rupees(row.expected_cash)}</td>
      <td>
        {row.settled ? (
          <div>
            <strong>{s.settled}</strong> {rupees(row.settled.received)}
            {row.settled.difference !== 0 ? <span className="ml-2 text-kumkum">{`${s.difference} ${money(row.settled.difference)}`}</span> : null}
            {row.settled.note ? <div className="text-small text-textMuted">{row.settled.note}</div> : null}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <input aria-label={`${s.received} ${who}`} inputMode="decimal" className="min-h-tap w-32 rounded-image border border-chipBorder px-2" value={received}
              onChange={(e) => { setReceived(e.target.value); setProblem(null); }} />
            {valid && diff !== 0 ? <span className="text-small text-kumkum">{`${s.difference} ${money(diff)}`}</span> : null}
            <input aria-label={`${s.note} ${who}`} placeholder={s.note} className="min-h-tap rounded-image border border-chipBorder px-2" value={note} onChange={(e) => { setNote(e.target.value); setProblem(null); }} />
            {row.open > 0 ? <span className="text-small text-textMuted">{s.openBlocks}</span> : null}
            {problem ? <span role="alert" className="text-small text-kumkum">{problem}</span> : null}
            <button type="button" className={btn} disabled={row.open > 0} aria-label={`${s.settle} ${who}`} onClick={() => {
              if (!valid) return setProblem(s.badAmount);
              if (diff !== 0 && note.trim() === '') return setProblem(s.noteRequired);
              onSettle(row.rider_id, n, note.trim() === '' ? null : note.trim());
            }}>{s.settle}</button>
          </div>
        )}
      </td>
    </tr>
  );
}

export function RidersPage({ lang, day, rows, error, onDay, onSettle }: RidersPageProps) {
  const s = t(lang).admin.ridersPage;
  const message = (code: string) => ({ load: t(lang).admin.boardPage.loadError, already_settled: s.already, note_required: s.noteRequired, bad_amount: s.badAmount } as Record<string, string>)[code] ?? t(lang).admin.pickPage.error;
  return (
    <section>
      <h1 className="text-title font-extrabold">{s.title}</h1>
      <label className="mt-3 block">{s.day}
        <input aria-label={s.day} type="date" className="ml-2 min-h-tap rounded-image border border-chipBorder px-2" value={day} onChange={(e) => onDay(e.target.value)} />
      </label>
      {error ? <p role="alert" className="mt-2 text-kumkum">{message(error)}</p> : null}
      {rows === null ? null : rows.length === 0 ? <p className="mt-3 text-textMuted">{s.empty}</p> : (
        <table className="mt-3 w-full text-left">
          <thead><tr><th>{s.rider}</th><th>{s.delivered}</th><th>{s.open}</th><th>{s.upi}</th><th>{s.expected}</th><th /></tr></thead>
          <tbody>{rows.map((r) => <Row key={`${r.rider_id}-${r.settled ? 'done' : 'open'}`} row={r} lang={lang} onSettle={onSettle} />)}</tbody>
        </table>
      )}
    </section>
  );
}
