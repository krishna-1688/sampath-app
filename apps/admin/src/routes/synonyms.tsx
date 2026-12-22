import { useState } from 'react';
import type { Boost, Synonym } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';
import type { FoundSize } from './banners';
import { whenSaved, type SaveResult } from '../lib/whenSaved';

export interface SynonymsPageProps {
  lang: Lang;
  synonyms: Synonym[];
  boosts: Boost[];
  found: FoundSize[];
  /** Pre-filled from the "asked for" list (a search that found nothing). */
  initialTerm: string;
  error: string | null;
  busy: boolean;
  onSaveSynonym: (term: string, mapsTo: string) => SaveResult;
  onDeleteSynonym: (id: number) => void;
  onSaveBoost: (q: string, productId: string, boost: number, note: string | null) => void;
  onDeleteBoost: (q: string, productId: string) => void;
  onSearch: (q: string) => void;
}
const field = 'min-h-tap rounded-image border border-chipBorder bg-white px-2';
const small = 'min-h-tap min-w-tap rounded-button border border-chipBorder px-2';
const primary = 'min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-40';

/** M5.6: search words (synonyms) and per-search boosts. A saved word changes the very next search. */
export function SynonymsPage(p: SynonymsPageProps) {
  const m = t(p.lang).admin.merch;
  const err = m.err as Record<string, string>;
  const [term, setTerm] = useState(p.initialTerm);
  const [mapsTo, setMapsTo] = useState('');
  const [bq, setBq] = useState('');
  const [find, setFind] = useState('');
  const [picked, setPicked] = useState<FoundSize | null>(null);
  const [strength, setStrength] = useState('0.5');
  const [note, setNote] = useState('');
  const [local, setLocal] = useState<string | null>(null);
  const shown = local ?? p.error;

  const saveSyn = () => {
    if (!term.trim() || !mapsTo.trim()) return setLocal('term_required');
    setLocal(null);
    whenSaved(p.onSaveSynonym(term.trim(), mapsTo.trim()), () => { setTerm(''); setMapsTo(''); });
  };
  const saveBoost = () => {
    if (!bq.trim()) return setLocal('term_required');
    if (!picked) return setLocal('no_such_product');
    const n = Number(strength);
    if (strength.trim() === '' || !Number.isFinite(n) || n < -1 || n > 1) return setLocal('bad_boost');
    setLocal(null);
    p.onSaveBoost(bq.trim(), picked.product_id, n, note.trim() || null);
  };
  const pname = (b: Boost) => (p.lang === 'ta' ? b.name_ta : b.name_en);

  return (
    <div className="mx-auto max-w-3xl p-5">
      <nav className="flex flex-wrap gap-3 text-small font-semibold">
        <a href="/banners">{m.nav.sections}</a><a href="/synonyms">{m.nav.synonyms}</a><a href="/requests">{m.nav.requests}</a>
      </nav>
      {shown ? <p role="alert" className="mt-2 font-semibold text-kumkum">{err[shown] ?? err.unknown}</p> : null}

      <h1 className="mt-3 text-section font-extrabold">{m.syn.title}</h1>
      <p className="text-small text-textMuted">{m.syn.hint}</p>
      <div className="mt-2 flex flex-wrap items-end gap-2 rounded-card bg-white p-3">
        <label className="flex flex-col">{m.syn.term}<input aria-label={m.syn.term} className={field} value={term} onChange={(e) => setTerm(e.target.value)} /></label>
        <span aria-hidden>→</span>
        <label className="flex flex-col">{m.syn.mapsTo}<input aria-label={m.syn.mapsTo} className={field} value={mapsTo} onChange={(e) => setMapsTo(e.target.value)} /></label>
        <button type="button" disabled={p.busy} className={primary} onClick={saveSyn}>{m.syn.save}</button>
      </div>
      {p.synonyms.length === 0 ? <p className="mt-2 text-textMuted">{m.syn.empty}</p> : null}
      <ul className="mt-2 flex flex-col gap-1">
        {p.synonyms.map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-card bg-white p-2">
            <span className="font-bold">{s.term}</span><span aria-hidden>→</span><span className="flex-1">{s.maps_to}</span>
            <button type="button" aria-label={`${m.delete} ${s.term}`} className={`${small} text-kumkum`} onClick={() => p.onDeleteSynonym(s.id)}>🗑</button>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 text-section font-extrabold">{m.boost.title}</h2>
      <div className="mt-2 flex flex-col gap-2 rounded-card bg-white p-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col">{m.boost.q}<input aria-label={m.boost.q} className={field} value={bq} onChange={(e) => setBq(e.target.value)} /></label>
          <label className="flex flex-col">{m.boost.strength}<input aria-label={m.boost.strength} type="number" step="0.1" min={-1} max={1} className={`${field} w-24`} value={strength} onChange={(e) => setStrength(e.target.value)} /></label>
          <label className="flex flex-col">{m.boost.note}<input aria-label={m.boost.note} className={field} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </div>
        <label className="flex flex-col">{m.search}
          <input aria-label={m.search} placeholder={m.searchHint} className={field} value={find} onChange={(e) => { setFind(e.target.value); p.onSearch(e.target.value); }} />
        </label>
        <ul className="flex flex-wrap gap-1">
          {p.found.map((f) => (
            <li key={f.variant_id}>
              <button type="button" aria-label={`${m.boost.pick} ${f.label}`} aria-pressed={picked?.product_id === f.product_id}
                className={`${small} ${picked?.product_id === f.product_id ? 'bg-shopGreen text-white' : ''}`} onClick={() => setPicked(f)}>{f.label}</button>
            </li>
          ))}
        </ul>
        <button type="button" disabled={p.busy} className={`${primary} self-start`} onClick={saveBoost}>{m.boost.save}</button>
      </div>
      {p.boosts.length === 0 ? <p className="mt-2 text-textMuted">{m.boost.empty}</p> : null}
      <ul className="mt-2 flex flex-col gap-1">
        {p.boosts.map((b) => (
          <li key={`${b.q}|${b.product_id}`} className="flex items-center gap-2 rounded-card bg-white p-2">
            <span className="font-bold">{b.q}</span><span aria-hidden>→</span><span className="flex-1">{pname(b)}</span>
            <span className="text-small">{b.boost > 0 ? `+${b.boost}` : b.boost}</span>
            <button type="button" aria-label={`${m.delete} ${b.q} ${pname(b)}`} className={`${small} text-kumkum`} onClick={() => p.onDeleteBoost(b.q, b.product_id)}>🗑</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
