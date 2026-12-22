import { useState } from 'react';
import type { AdminKit, AdminSection, KitInput, SectionInput } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';
import { whenSaved, type SaveResult } from '../lib/whenSaved';

/** One size found by the product search box (used for section rows, kits and boosts). */
export interface FoundSize { product_id: string; variant_id: string; label: string; available: boolean }

export interface BannersPageProps {
  lang: Lang;
  /** Today's date in IST, YYYY-MM-DD: decides Live / Starts later / Ended. */
  today: string;
  sections: AdminSection[];
  kits: AdminKit[];
  zones: string[];
  found: FoundSize[];
  error: string | null;
  busy: boolean;
  onSaveSection: (s: SectionInput) => SaveResult;
  onDeleteSection: (id: number) => void;
  onMoveSection: (id: number, dir: 'up' | 'down') => void;
  onSaveKit: (k: KitInput) => SaveResult;
  onDeleteKit: (id: number) => void;
  onSearch: (q: string) => void;
}

export type SectionState = 'live' | 'scheduled' | 'ended' | 'off';
/** Dates are whole IST days: a section is live from starts_on through the end of ends_on (D-004, M5.6). */
export function sectionState(s: { starts_on: string | null; ends_on: string | null; active: boolean }, today: string): SectionState {
  if (!s.active) return 'off';
  if (s.starts_on && today < s.starts_on) return 'scheduled';
  if (s.ends_on && today > s.ends_on) return 'ended';
  return 'live';
}

const KINDS = ['product_rail', 'kit_rail', 'banner_carousel', 'offers_rail', 'category_grid', 'buy_again', 'recently_viewed', 'list_photo_cta'] as const;
type SecDraft = { id?: number; kind: string; title_ta: string; title_en: string; starts_on: string; ends_on: string; zones: string[]; active: boolean; rule: Record<string, unknown>;
  products: { product_id: string; label: string }[]; banners: { image: string; link: string }[] };
type KitDraft = { id?: number; name_ta: string; name_en: string; active: boolean; items: { variant_id: string; qty: number; label: string; available: boolean }[] };
const field = 'min-h-tap rounded-image border border-chipBorder bg-white px-2';
const small = 'min-h-tap min-w-tap rounded-button border border-chipBorder px-2';
const primary = 'min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-40';

/** M5.6 (design A1 "Banners and kits"): home sections with dates and zones, and kits. */
export function BannersPage(p: BannersPageProps) {
  const m = t(p.lang).admin.merch;
  const err = m.err as Record<string, string>;
  const kinds = m.kind as Record<string, string>;
  const [sec, setSec] = useState<SecDraft | null>(null);
  const [kit, setKit] = useState<KitDraft | null>(null);
  const [q, setQ] = useState('');
  const [local, setLocal] = useState<string | null>(null);
  const shown = local ?? p.error;
  const title = (s: { title_ta: string | null; title_en: string | null; kind: string }) => (p.lang === 'ta' ? s.title_ta : s.title_en) ?? s.title_en ?? s.title_ta ?? kinds[s.kind] ?? s.kind;
  const kitName = (k: { name_ta: string; name_en: string }) => (p.lang === 'ta' ? k.name_ta : k.name_en);

  const openSection = (s?: AdminSection) => {
    setKit(null); setLocal(null);
    setSec(s ? { id: s.id, kind: s.kind, title_ta: s.title_ta ?? '', title_en: s.title_en ?? '', starts_on: s.starts_on ?? '', ends_on: s.ends_on ?? '', zones: s.zone_codes ?? [], active: s.active, rule: s.rule,
      products: s.items.filter((i) => i.product_id).map((i) => ({ product_id: i.product_id!, label: (p.lang === 'ta' ? i.name_ta : i.name_en) ?? '' })),
      banners: s.items.filter((i) => !i.product_id).map((i) => ({ image: i.image ?? '', link: i.link ?? '' })) }
      : { kind: 'product_rail', title_ta: '', title_en: '', starts_on: '', ends_on: '', zones: [], active: true, rule: { source: 'manual' }, products: [], banners: [] });
  };
  const saveSection = () => {
    if (!sec) return;
    if (sec.starts_on && sec.ends_on && sec.ends_on < sec.starts_on) return setLocal('bad_dates');
    setLocal(null);
    const items = sec.kind === 'banner_carousel' ? sec.banners.filter((b) => b.image.trim()).map((b) => ({ image: b.image.trim(), link: b.link.trim() || null }))
      : sec.kind === 'product_rail' ? sec.products.map((x) => ({ product_id: x.product_id })) : [];
    whenSaved(p.onSaveSection({ ...(sec.id ? { id: sec.id } : {}), kind: sec.kind, title_ta: sec.title_ta.trim() || null, title_en: sec.title_en.trim() || null, rule: sec.kind === 'product_rail' ? { source: 'manual' } : sec.rule,
      starts_on: sec.starts_on || null, ends_on: sec.ends_on || null, zone_codes: sec.zones.length ? sec.zones : null, active: sec.active, items }), () => setSec(null));
  };
  const openKit = (k?: AdminKit) => {
    setSec(null); setLocal(null);
    setKit(k ? { id: k.id, name_ta: k.name_ta, name_en: k.name_en, active: k.active, items: k.items.map((i) => ({ variant_id: i.variant_id, qty: i.qty, label: `${p.lang === 'ta' ? i.name_ta : i.name_en} ${i.size_label}`, available: true })) }
      : { name_ta: '', name_en: '', active: true, items: [] });
  };
  const saveKit = () => {
    if (!kit) return;
    if (!kit.name_ta.trim() || !kit.name_en.trim()) return setLocal('names_required');
    if (kit.items.length === 0) return setLocal('no_items');
    if (kit.items.some((i) => !Number.isInteger(i.qty) || i.qty < 1)) return setLocal('bad_qty');
    setLocal(null);
    whenSaved(p.onSaveKit({ ...(kit.id ? { id: kit.id } : {}), name_ta: kit.name_ta.trim(), name_en: kit.name_en.trim(), active: kit.active, items: kit.items.map((i) => ({ variant_id: i.variant_id, qty: i.qty })) }), () => setKit(null));
  };

  const finder = (onPick: (f: FoundSize) => void) => (
    <div className="mt-2 flex flex-col gap-1">
      <label className="flex flex-col">{m.search}
        <input aria-label={m.search} placeholder={m.searchHint} className={field} value={q} onChange={(e) => { setQ(e.target.value); p.onSearch(e.target.value); }} />
      </label>
      <ul className="flex flex-wrap gap-1">
        {p.found.map((f) => (
          <li key={f.variant_id}>
            <button type="button" aria-label={`${m.addItem} ${f.label}`} className={`${small} ${f.available ? '' : 'text-textMuted'}`} onClick={() => onPick(f)}>+ {f.label}</button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="mx-auto max-w-4xl p-5">
      <nav className="flex flex-wrap gap-3 text-small font-semibold">
        <a href="/banners">{m.nav.sections}</a><a href="/synonyms">{m.nav.synonyms}</a><a href="/requests">{m.nav.requests}</a>
      </nav>
      {shown ? <p role="alert" className="mt-2 font-semibold text-kumkum">{err[shown] ?? err.unknown}</p> : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-section font-extrabold">{m.sec.title}</h1>
        <button type="button" className={`${small} ml-auto`} onClick={() => openSection()}>{m.sec.add}</button>
      </div>
      {sec ? (
        <div className="mt-3 flex flex-col gap-2 rounded-card bg-white p-3" data-testid="section-form">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col">{m.sec.kind}
              <select aria-label={m.sec.kind} className={field} value={sec.kind} onChange={(e) => setSec({ ...sec, kind: e.target.value })}>{KINDS.map((k) => <option key={k} value={k}>{kinds[k]}</option>)}</select>
            </label>
            <label className="flex flex-col">{m.sec.titleTa}<input aria-label={m.sec.titleTa} className={field} value={sec.title_ta} onChange={(e) => setSec({ ...sec, title_ta: e.target.value })} /></label>
            <label className="flex flex-col">{m.sec.titleEn}<input aria-label={m.sec.titleEn} className={field} value={sec.title_en} onChange={(e) => setSec({ ...sec, title_en: e.target.value })} /></label>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col">{m.sec.startsOn}<input type="date" aria-label={m.sec.startsOn} className={field} value={sec.starts_on} onChange={(e) => setSec({ ...sec, starts_on: e.target.value })} /></label>
            <label className="flex flex-col">{m.sec.endsOn}<input type="date" aria-label={m.sec.endsOn} className={field} value={sec.ends_on} onChange={(e) => setSec({ ...sec, ends_on: e.target.value })} /></label>
            <fieldset className="flex items-center gap-2"><legend>{m.sec.zones}</legend>
              {p.zones.map((z) => (
                <label key={z} className="flex min-h-tap items-center gap-1">
                  <input type="checkbox" aria-label={z} checked={sec.zones.includes(z)} onChange={(e) => setSec({ ...sec, zones: e.target.checked ? [...sec.zones, z] : sec.zones.filter((x) => x !== z) })} />{z}
                </label>
              ))}
            </fieldset>
            <label className="flex min-h-tap items-center gap-1"><input type="checkbox" aria-label={m.sec.active} checked={sec.active} onChange={(e) => setSec({ ...sec, active: e.target.checked })} />{m.sec.active}</label>
          </div>
          {sec.kind === 'product_rail' ? (
            <div>
              <p className="font-semibold">{m.sec.items}</p>
              {sec.products.length === 0 ? <p className="text-small text-textMuted">{m.sec.noItems}</p> : null}
              <ul className="flex flex-wrap gap-1">
                {sec.products.map((x) => (
                  <li key={x.product_id} className="flex items-center gap-1 rounded-button border border-chipBorder px-2">{x.label}
                    <button type="button" aria-label={`${m.delete} ${x.label}`} className={small} onClick={() => setSec({ ...sec, products: sec.products.filter((y) => y.product_id !== x.product_id) })}>×</button>
                  </li>
                ))}
              </ul>
              {finder((f) => { if (!sec.products.some((x) => x.product_id === f.product_id)) setSec({ ...sec, products: [...sec.products, { product_id: f.product_id, label: f.label }] }); })}
            </div>
          ) : null}
          {sec.kind === 'banner_carousel' ? (
            <div className="flex flex-col gap-1">
              {[...sec.banners, { image: '', link: '' }].map((b, i) => (
                <div key={i} className="flex flex-wrap gap-2">
                  <input aria-label={`${m.sec.imageUrl} ${i + 1}`} placeholder={m.sec.imageUrl} className={field} value={b.image}
                    onChange={(e) => { const next = [...sec.banners]; next[i] = { ...b, image: e.target.value }; setSec({ ...sec, banners: next }); }} />
                  <input aria-label={`${m.sec.link} ${i + 1}`} placeholder={m.sec.link} className={field} value={b.link}
                    onChange={(e) => { const next = [...sec.banners]; next[i] = { ...b, link: e.target.value }; setSec({ ...sec, banners: next }); }} />
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex gap-2">
            <button type="button" disabled={p.busy} className={primary} onClick={saveSection}>{m.save}</button>
            <button type="button" className={small} onClick={() => setSec(null)}>{m.cancel}</button>
          </div>
        </div>
      ) : null}
      <ul className="mt-3 flex flex-col gap-1">
        {p.sections.map((s, i) => {
          const st = sectionState(s, p.today);
          const name = title(s);
          return (
            <li key={s.id} data-testid="section-row" className="flex flex-wrap items-center gap-2 rounded-card bg-white p-2">
              <span className="flex-1 font-bold">{name} <span className="text-small font-normal text-textMuted">· {kinds[s.kind] ?? s.kind}</span></span>
              <span className="text-small">{s.starts_on || s.ends_on ? `${s.starts_on ?? '…'} – ${s.ends_on ?? '…'}` : m.sec.always}{s.zone_codes ? ` · ${s.zone_codes.join(', ')}` : ''}</span>
              <span className={`rounded-button px-2 text-small font-semibold ${st === 'live' ? 'bg-shopGreen text-white' : 'text-textMuted'}`}>{m.state[st]}</span>
              {i > 0 ? <button type="button" aria-label={`${m.up} ${name}`} className={small} onClick={() => p.onMoveSection(s.id, 'up')}>▲</button> : null}
              {i < p.sections.length - 1 ? <button type="button" aria-label={`${m.down} ${name}`} className={small} onClick={() => p.onMoveSection(s.id, 'down')}>▼</button> : null}
              <button type="button" aria-label={`${m.edit} ${name}`} className={small} onClick={() => openSection(s)}>✎</button>
              <button type="button" aria-label={`${m.delete} ${name}`} className={`${small} text-kumkum`} onClick={() => { if (window.confirm(`${m.delete}: ${name}?`)) p.onDeleteSection(s.id); }}>🗑</button>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <h2 className="text-section font-extrabold">{m.kit.title}</h2>
        <button type="button" className={`${small} ml-auto`} onClick={() => openKit()}>{m.kit.add}</button>
      </div>
      {kit ? (
        <div className="mt-3 flex flex-col gap-2 rounded-card bg-white p-3" data-testid="kit-form">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col">{m.kit.nameTa}<input aria-label={m.kit.nameTa} className={field} value={kit.name_ta} onChange={(e) => setKit({ ...kit, name_ta: e.target.value })} /></label>
            <label className="flex flex-col">{m.kit.nameEn}<input aria-label={m.kit.nameEn} className={field} value={kit.name_en} onChange={(e) => setKit({ ...kit, name_en: e.target.value })} /></label>
            <label className="flex min-h-tap items-center gap-1"><input type="checkbox" aria-label={m.kit.active} checked={kit.active} onChange={(e) => setKit({ ...kit, active: e.target.checked })} />{m.kit.active}</label>
          </div>
          <ul className="flex flex-col gap-1">
            {kit.items.map((it) => (
              <li key={it.variant_id} className="flex flex-wrap items-center gap-2">
                <span className="flex-1">{it.label}</span>
                {!it.available ? <span className="text-small font-semibold text-kumkum">{m.kit.willSkip}</span> : null}
                <input type="number" min={1} aria-label={`${m.kit.qty} ${it.label}`} className={`${field} w-20`} value={it.qty}
                  onChange={(e) => setKit({ ...kit, items: kit.items.map((x) => (x.variant_id === it.variant_id ? { ...x, qty: Number(e.target.value) } : x)) })} />
                <button type="button" aria-label={`${m.delete} ${it.label}`} className={small} onClick={() => setKit({ ...kit, items: kit.items.filter((x) => x.variant_id !== it.variant_id) })}>×</button>
              </li>
            ))}
          </ul>
          {finder((f) => { if (!kit.items.some((x) => x.variant_id === f.variant_id)) setKit({ ...kit, items: [...kit.items, { variant_id: f.variant_id, qty: 1, label: f.label, available: f.available }] }); })}
          <div className="flex gap-2">
            <button type="button" disabled={p.busy} className={primary} onClick={saveKit}>{m.save}</button>
            <button type="button" className={small} onClick={() => setKit(null)}>{m.cancel}</button>
          </div>
        </div>
      ) : null}
      <ul className="mt-3 flex flex-col gap-1">
        {p.kits.map((k) => (
          <li key={k.id} data-testid="kit-row" className="flex flex-wrap items-center gap-2 rounded-card bg-white p-2">
            <span className="flex-1 font-bold">{kitName(k)}</span>
            <span className="text-small">{m.kit.items.replace('{n}', String(k.items.length))}</span>
            <span className={`rounded-button px-2 text-small font-semibold ${k.active ? 'bg-shopGreen text-white' : 'text-textMuted'}`}>{k.active ? m.state.live : m.state.off}</span>
            <button type="button" aria-label={`${m.edit} ${kitName(k)}`} className={small} onClick={() => openKit(k)}>✎</button>
            <button type="button" aria-label={`${m.delete} ${kitName(k)}`} className={`${small} text-kumkum`} onClick={() => { if (window.confirm(`${m.delete}: ${kitName(k)}?`)) p.onDeleteKit(k.id); }}>🗑</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
