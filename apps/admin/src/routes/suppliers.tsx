import { useState } from 'react';
import type { Supplier } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';
import { whenSaved, type SaveResult } from '../lib/whenSaved';

export interface SupplierInput { id?: number; name: string; phone: string | null; visit_day: string | null; lead_days: number | null; notes: string | null }
export interface SuppliersPageProps {
  lang: Lang;
  suppliers: Supplier[];
  error: string | null;
  /** The number of items changed by the last delayed / back action, as text. */
  note: string | null;
  busy: boolean;
  onSave: (s: SupplierInput) => SaveResult;
  onDelayed: (id: number, delayed: boolean) => void;
}
type Draft = { id?: number; name: string; phone: string; visit: string; lead: string; notes: string };
const field = 'min-h-tap rounded-image border border-chipBorder bg-white px-2';
const small = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen disabled:opacity-40';

/** M4.7: suppliers, and the "supplier delayed" switch that hides their items from sale. */
export function SuppliersPage(p: SuppliersPageProps) {
  const c = t(p.lang).admin.catalogue;
  const s = c.sup;
  const err = c.err as Record<string, string>;
  const [d, setD] = useState<Draft | null>(null);
  const [local, setLocal] = useState<string | null>(null);
  const shown = local ?? p.error;
  const save = () => {
    if (!d) return;
    if (!d.name.trim()) return setLocal('name_required');
    setLocal(null);
    const lead = d.lead.trim() === '' ? null : Number(d.lead);
    whenSaved(p.onSave({ ...(d.id ? { id: d.id } : {}), name: d.name.trim(), phone: d.phone.trim() || null, visit_day: d.visit.trim() || null, lead_days: lead !== null && Number.isFinite(lead) ? lead : null, notes: d.notes.trim() || null }), () => setD(null));
  };
  return (
    <div className="mx-auto max-w-3xl p-5">
      <div className="flex items-center gap-2">
        <h1 className="text-section font-extrabold">{s.title}</h1>
        <button type="button" className={`${small} ml-auto`} onClick={() => setD({ name: '', phone: '', visit: '', lead: '', notes: '' })}>{s.new}</button>
      </div>
      {d ? (
        <div className="mt-3 grid gap-2 rounded-card bg-white p-3" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <label className="flex flex-col">{s.name}<input aria-label={s.name} className={field} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
          <label className="flex flex-col">{s.phone}<input aria-label={s.phone} inputMode="tel" className={field} value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} /></label>
          <label className="flex flex-col">{s.visit}<input aria-label={s.visit} className={field} value={d.visit} onChange={(e) => setD({ ...d, visit: e.target.value })} /></label>
          <label className="flex flex-col">{s.lead}<input aria-label={s.lead} inputMode="numeric" className={field} value={d.lead} onChange={(e) => setD({ ...d, lead: e.target.value })} /></label>
          <label className="col-span-2 flex flex-col">{s.notes}<input aria-label={s.notes} className={field} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} /></label>
          <button type="button" disabled={p.busy} className="min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-40" onClick={save}>{s.save}</button>
        </div>
      ) : null}
      {shown ? <p role="alert" className="mt-2 font-semibold text-kumkum">{err[shown] ?? err.unknown}</p> : null}
      {p.note ? <p className="mt-2 font-bold text-shopGreen">{s.done.replace('{n}', p.note)}</p> : null}
      {p.suppliers.length === 0 ? <p className="mt-3">{s.empty}</p> : null}
      <ul className="mt-3 flex flex-col gap-2">
        {p.suppliers.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 rounded-card bg-white p-3">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{x.name} {x.delayed ? <span className="ml-2 rounded bg-tagYellowBg px-2 text-small font-bold text-kumkum">{s.delayed}</span> : null}</div>
              <div className="text-small text-textMuted">{[x.phone, x.visit_day, x.lead_days !== null ? `${x.lead_days}d` : null].filter(Boolean).join(' · ')}</div>
            </div>
            <span className="text-small">{s.items.replace('{n}', String(x.items))}</span>
            <button type="button" className={small} aria-label={`${c.cats.edit} ${x.name}`} onClick={() => setD({ id: x.id, name: x.name, phone: x.phone ?? '', visit: x.visit_day ?? '', lead: x.lead_days !== null ? String(x.lead_days) : '', notes: x.notes ?? '' })}>✎</button>
            <button type="button" disabled={p.busy} className={small} aria-label={`${x.delayed ? s.markBack : s.markDelayed} ${x.name}`} onClick={() => p.onDelayed(x.id, !x.delayed)}>{x.delayed ? s.markBack : s.markDelayed}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
