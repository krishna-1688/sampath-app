import { useState } from 'react';
import type { StockRow } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';

export interface StockPageProps {
  lang: Lang;
  rows: StockRow[];
  /** 'load' | a StockError code | null */
  error: string | null;
  busy: string[];
  note: string | null;
  onIn: (variantId: string, qty: number) => void;
  onCount: (variantId: string, counted: number) => void;
  onRetry: () => void;
}

const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen disabled:opacity-40';

function Row({ r, lang, busy, p }: { r: StockRow; lang: Lang; busy: boolean; p: StockPageProps }) {
  const s = t(lang).admin.stockPage;
  const [qty, setQty] = useState('');
  const [bad, setBad] = useState(false);
  const n = qty.trim() === '' ? NaN : Number(qty);
  const name = lang === 'ta' ? r.name_ta : r.name_en;

  const run = (min: 'positive' | 'zero', fn: (id: string, v: number) => void) => {
    if (!Number.isFinite(n) || n < 0 || (min === 'positive' && n === 0)) return setBad(true);
    setBad(false);
    fn(r.variant_id, n);
    setQty('');
  };

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-card bg-white p-3">
      <div className="min-w-0 flex-1">
        <div className="font-bold">{name}{r.size ? `, ${r.size}` : ''}</div>
        <div className="flex flex-wrap gap-2 text-small text-textMuted">
          {r.stock === null ? <span>{s.noFigure}</span> : <span>{s.stock.replace('{n}', String(r.stock))}</span>}
          {r.flagged ? <b className="text-kumkum">{s.flagged}</b> : r.low ? <b>{s.low}</b> : null}
          {r.missing_7d > 0 ? <span>{s.missed.replace('{n}', String(r.missing_7d))}</span> : null}
          {!r.available ? <span>{s.hidden}</span> : null}
        </div>
      </div>
      <label className="flex items-center gap-2">
        <span className="sr-only">{s.qty}</span>
        <input aria-label={s.qty} inputMode="decimal" className="min-h-tap w-24 rounded-image border border-chipBorder px-2" value={qty} onChange={(e) => { setQty(e.target.value); setBad(false); }} />
      </label>
      <button type="button" disabled={busy} className="min-h-tap rounded-button bg-shopGreen px-3 font-semibold text-white disabled:opacity-40" onClick={() => run('positive', p.onIn)}>{s.add}</button>
      <button type="button" disabled={busy} className={btn} onClick={() => run('zero', p.onCount)}>{s.count}</button>
      {bad ? <p role="alert" className="w-full font-semibold text-kumkum">{s.bad}</p> : null}
    </li>
  );
}

/** Low-stock and to-count list with stock in and count per row. Stock in from here carries no supplier. */
export function StockPage(p: StockPageProps) {
  const s = t(p.lang).admin.stockPage;
  return (
    <div className="mx-auto max-w-3xl p-5">
      <h1 className="text-section font-extrabold">{s.title}</h1>
      <p className="text-textMuted">{s.help}</p>
      {p.error === 'load' ? (
        <div role="alert" className="mt-3 flex items-center gap-3"><span>{s.loadError}</span><button type="button" className={btn} onClick={p.onRetry}>{s.retry}</button></div>
      ) : p.error ? <p role="alert" className="mt-3 font-semibold text-kumkum">{s.error}</p> : null}
      {p.note ? <p role="status" className="mt-3 font-semibold text-shopGreen">{p.note}</p> : null}
      {p.rows.length === 0 && p.error !== 'load' ? <p className="mt-4">{s.empty}</p> : null}
      <ul className="mt-3 flex flex-col gap-2">
        {p.rows.map((r) => <Row key={r.variant_id} r={r} lang={p.lang} busy={p.busy.includes(r.variant_id)} p={p} />)}
      </ul>
    </div>
  );
}
