import type { AdminCategory, ListedProduct, Supplier } from '@sampath/api';
import { rupees, t, type Lang } from '@sampath/shared';

export type ProductFilter = 'all' | 'low' | 'hidden';
export interface ProductsPageProps {
  lang: Lang;
  categories: AdminCategory[];
  suppliers: Supplier[];
  rows: ListedProduct[];
  total: number;
  filter: ProductFilter;
  categoryId: number | null;
  supplierId: number | null;
  q: string;
  error: string | null;
  onFilter: (f: ProductFilter) => void;
  onCategory: (id: number | null) => void;
  onSupplier: (id: number | null) => void;
  onSearch: (q: string) => void;
  onMore: () => void;
  onRetry: () => void;
  openHref: (id: string) => string;
  newHref: string;
  /** Links to the other catalogue pages (categories, today's prices, import). */
  moreLinks?: { href: string; label: string }[];
}

const select = 'min-h-tap rounded-image border border-chipBorder bg-white px-2';

/** Design A4: browse products by category or supplier, with Low stock and Hidden filters and search. */
export function ProductsPage(p: ProductsPageProps) {
  const c = t(p.lang).admin.catalogue;
  const s = c.products;
  const top = p.categories.filter((x) => x.parent_id === null);
  const name = (x: { name_ta: string; name_en: string }) => (p.lang === 'ta' ? x.name_ta : x.name_en);
  return (
    <div className="mx-auto max-w-5xl p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-section font-extrabold">{s.title}</h1>
        <span className="text-textMuted">{s.count.replace('{n}', String(p.total))}</span>
        <a href={p.newHref} className="ml-auto flex min-h-tap items-center rounded-button bg-shopGreen px-4 font-semibold text-white">{s.new}</a>
      </div>
      {p.moreLinks?.length ? <nav className="mt-2 flex flex-wrap gap-3">{p.moreLinks.map((l) => <a key={l.href} href={l.href} className="min-h-tap py-2 text-shopGreen underline">{l.label}</a>)}</nav> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(['all', 'low', 'hidden'] as const).map((f) => (
          <button key={f} type="button" aria-pressed={p.filter === f} onClick={() => p.onFilter(f)}
            className={`min-h-tap rounded-chip border px-3 font-semibold ${p.filter === f ? 'border-shopGreen bg-shopGreen text-white' : 'border-chipBorder bg-white'}`}>{s[f]}</button>
        ))}
        <select aria-label={s.allCategories} className={select} value={p.categoryId ?? ''} onChange={(e) => p.onCategory(e.target.value === '' ? null : Number(e.target.value))}>
          <option value="">{s.allCategories}</option>
          {top.flatMap((cat) => [
            <option key={cat.id} value={cat.id}>{`${name(cat)} (${cat.products})`}</option>,
            ...p.categories.filter((k) => k.parent_id === cat.id).map((k) => <option key={k.id} value={k.id}>{`— ${name(k)} (${k.products})`}</option>),
          ])}
        </select>
        <select aria-label={s.allSuppliers} className={select} value={p.supplierId ?? ''} onChange={(e) => p.onSupplier(e.target.value === '' ? null : Number(e.target.value))}>
          <option value="">{s.allSuppliers}</option>
          {p.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <input aria-label={s.search} placeholder={s.search} className={`${select} flex-1`} defaultValue={p.q} onChange={(e) => p.onSearch(e.target.value)} />
      </div>

      {p.error ? <div role="alert" className="mt-3 flex items-center gap-3"><span>{c.err.load}</span><button type="button" className="min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen" onClick={p.onRetry}>{c.err.retry}</button></div> : null}
      {!p.error && p.rows.length === 0 ? <p className="mt-4">{s.empty}</p> : null}
      <ul className="mt-3 flex flex-col gap-2">
        {p.rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-card bg-white p-3">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{name(r)}</div>
              <div className="flex flex-wrap gap-x-4 text-small text-textMuted">
                {r.variants.map((v) => (
                  <span key={v.id}>
                    {`${v.size_label} · ${rupees(v.price)}`}
                    {v.stock !== null && v.stock <= 0 ? <b className="ml-1 text-kumkum">{s.outOfStock}</b> : v.stock !== null && v.low_at !== null && v.stock <= v.low_at ? <b className="ml-1 text-kumkum">{s.left.replace('{n}', String(v.stock))}</b> : null}
                  </span>
                ))}
              </div>
            </div>
            <span className="text-small">{s.photos.replace('{n}', String(r.photos))}</span>
            <span className={`rounded px-2 text-small font-bold ${r.in_delivery ? 'bg-tagGreenBg text-shopGreen' : 'bg-tagYellowBg'}`}>{r.in_delivery ? s.inApp : s.notInApp}</span>
            <a href={p.openHref(r.id)} aria-label={`${s.open} ${name(r)}`} className="min-h-tap rounded-button border border-shopGreen px-3 py-2 font-semibold text-shopGreen">{s.open}</a>
          </li>
        ))}
      </ul>
      {p.rows.length < p.total ? <button type="button" className="mt-3 min-h-tap rounded-button border border-shopGreen px-4 font-semibold text-shopGreen" onClick={p.onMore}>{s.more}</button> : null}
    </div>
  );
}
