import { useState } from 'react';
import type { DailyPriceItem } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';
import { whenSaved, type SaveResult } from '../lib/whenSaved';

export interface PricesPageProps {
  lang: Lang;
  rows: DailyPriceItem[];
  /** When the prices were last set, already formatted for display, or null if never. */
  setAt: string | null;
  error: string | null;
  note: string | null;
  busy: boolean;
  onSave: (changes: { variant_id: string; price: number }[]) => SaveResult;
}

/** M4.9: set today's price for the vegetable-type items, in one go. */
export function PricesPage(p: PricesPageProps) {
  const c = t(p.lang).admin.catalogue;
  const s = c.prices;
  const err = c.err as Record<string, string>;
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [local, setLocal] = useState<string[]>([]);
  const [nothing, setNothing] = useState(false);
  const changed = p.rows.filter((r) => edits[r.variant_id] !== undefined && edits[r.variant_id] !== String(r.price));
  const shown = [...local, ...(p.error && !local.includes(p.error) ? [p.error] : [])];

  const save = () => {
    const problems = new Set<string>();
    const out: { variant_id: string; price: number }[] = [];
    for (const r of changed) {
      const raw = edits[r.variant_id]!.trim();
      const n = Number(raw);
      if (raw === '' || !Number.isFinite(n) || n <= 0) problems.add('bad_price');
      else if (n > r.mrp) problems.add('price_over_mrp');
      else out.push({ variant_id: r.variant_id, price: n });
    }
    setLocal([...problems]);
    setNothing(changed.length === 0);
    if (problems.size > 0 || out.length === 0) return;
    whenSaved(p.onSave(out), () => setEdits({}));
  };
  const name = (r: DailyPriceItem) => (p.lang === 'ta' ? r.name_ta : r.name_en);
  return (
    <div className="mx-auto max-w-3xl p-5">
      <h1 className="text-section font-extrabold">{s.title}</h1>
      <p className="text-textMuted">{p.setAt ? s.setAt.replace('{time}', p.setAt) : s.never}</p>
      {p.rows.length === 0 ? <p className="mt-3">{s.empty}</p> : null}
      <ul className="mt-3 flex flex-col gap-2">
        {p.rows.map((r) => (
          <li key={r.variant_id} className="flex items-center gap-3 rounded-card bg-white p-3">
            <span className="flex-1 font-bold">{name(r)} <span className="font-normal text-textMuted">{r.size_label}</span></span>
            <span className="text-small text-textMuted">{s.mrp.replace('{n}', String(r.mrp))}</span>
            <span>₹</span>
            <input aria-label={`${name(r)} ${r.size_label}`} inputMode="decimal" className="min-h-tap w-24 rounded-image border border-chipBorder px-2 text-right" value={edits[r.variant_id] ?? String(r.price)} onChange={(e) => { setNothing(false); setEdits((m) => ({ ...m, [r.variant_id]: e.target.value })); }} />
          </li>
        ))}
      </ul>
      {shown.length > 0 ? <div role="alert" className="mt-3 font-semibold text-kumkum">{shown.map((k) => <div key={k}>{err[k] ?? err.unknown}</div>)}</div> : null}
      {p.note && shown.length === 0 ? <p className="mt-3 font-bold text-shopGreen">{s.saved.replace('{n}', p.note)}</p> : null}
      {nothing && shown.length === 0 ? <p className="mt-3">{s.nothing}</p> : null}
      <div className="mt-4 flex items-center gap-3">
        <button type="button" disabled={p.busy} className="min-h-tap rounded-button bg-shopGreen px-6 font-semibold text-white disabled:opacity-40" onClick={save}>{s.save}</button>
        {changed.length > 0 ? <span>{s.changed.replace('{n}', String(changed.length))}</span> : null}
      </div>
    </div>
  );
}
