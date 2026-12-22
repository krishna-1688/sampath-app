import { useState } from 'react';
import type { AdminCategory } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';
import { whenSaved, type SaveResult } from '../lib/whenSaved';

export interface CategoriesPageProps {
  lang: Lang;
  categories: AdminCategory[];
  error: string | null;
  busy: boolean;
  onSave: (c: { id?: number; name_ta: string; name_en: string; parent_id: number | null }) => SaveResult;
  onDelete: (id: number) => void;
  onMove: (id: number, dir: 'up' | 'down') => void;
}
type Draft = { id?: number; name_ta: string; name_en: string; parent: string; sub: boolean };
const field = 'min-h-tap rounded-image border border-chipBorder bg-white px-2';
const small = 'min-h-tap min-w-tap rounded-button border border-chipBorder px-2';

/** M4.6: add, rename, reorder and delete categories and sub-categories (two levels). */
export function CategoriesPage(p: CategoriesPageProps) {
  const c = t(p.lang).admin.catalogue;
  const s = c.cats;
  const err = c.err as Record<string, string>;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [local, setLocal] = useState<string | null>(null);
  const name = (x: AdminCategory) => (p.lang === 'ta' ? x.name_ta : x.name_en);
  const top = p.categories.filter((x) => x.parent_id === null);
  const ordered = top.flatMap((x) => [x, ...p.categories.filter((k) => k.parent_id === x.id)]);
  const siblings = (x: AdminCategory) => p.categories.filter((k) => k.parent_id === x.parent_id);
  const shown = local ?? p.error;

  const save = () => {
    if (!draft) return;
    if (!draft.name_ta.trim() || !draft.name_en.trim()) return setLocal('names_required');
    setLocal(null);
    whenSaved(p.onSave({ ...(draft.id ? { id: draft.id } : {}), name_ta: draft.name_ta.trim(), name_en: draft.name_en.trim(), parent_id: draft.sub && draft.parent !== '' ? Number(draft.parent) : null }), () => setDraft(null));
  };
  return (
    <div className="mx-auto max-w-3xl p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-section font-extrabold">{s.title}</h1>
        <button type="button" className={`${small} ml-auto`} onClick={() => setDraft({ name_ta: '', name_en: '', parent: '', sub: false })}>{s.newTop}</button>
        <button type="button" className={small} onClick={() => setDraft({ name_ta: '', name_en: '', parent: top[0] ? String(top[0].id) : '', sub: true })}>{s.newSub}</button>
      </div>
      {draft ? (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-card bg-white p-3">
          <label className="flex flex-col">{s.nameTa}<input aria-label={s.nameTa} className={field} value={draft.name_ta} onChange={(e) => setDraft({ ...draft, name_ta: e.target.value })} /></label>
          <label className="flex flex-col">{s.nameEn}<input aria-label={s.nameEn} className={field} value={draft.name_en} onChange={(e) => setDraft({ ...draft, name_en: e.target.value })} /></label>
          {draft.sub ? (
            <label className="flex flex-col">{s.parent}
              <select aria-label={s.parent} className={field} value={draft.parent} onChange={(e) => setDraft({ ...draft, parent: e.target.value })}>{top.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}</select>
            </label>
          ) : null}
          <button type="button" disabled={p.busy} className="min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-40" onClick={save}>{s.save}</button>
        </div>
      ) : null}
      {shown ? <p role="alert" className="mt-2 font-semibold text-kumkum">{err[shown] ?? err.unknown}</p> : null}
      <ul className="mt-3 flex flex-col gap-1">
        {ordered.map((x) => {
          const sib = siblings(x);
          const i = sib.findIndex((k) => k.id === x.id);
          return (
            <li key={x.id} className={`flex items-center gap-2 rounded-card bg-white p-2 ${x.parent_id ? 'ml-8' : ''}`}>
              <span className="flex-1 font-bold">{name(x)}</span>
              <span className="text-small text-textMuted">{s.products.replace('{n}', String(x.products))}</span>
              {i > 0 ? <button type="button" aria-label={`${s.up} ${name(x)}`} className={small} onClick={() => p.onMove(x.id, 'up')}>▲</button> : null}
              {i < sib.length - 1 ? <button type="button" aria-label={`${s.down} ${name(x)}`} className={small} onClick={() => p.onMove(x.id, 'down')}>▼</button> : null}
              <button type="button" aria-label={`${s.edit} ${name(x)}`} className={small} onClick={() => setDraft({ id: x.id, name_ta: x.name_ta, name_en: x.name_en, parent: x.parent_id ? String(x.parent_id) : '', sub: x.parent_id !== null })}>✎</button>
              <button type="button" aria-label={`${s.delete} ${name(x)}`} className={`${small} text-kumkum`} onClick={() => { if (window.confirm(s.confirm.replace('{name}', name(x)))) p.onDelete(x.id); }}>🗑</button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
