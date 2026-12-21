import { useState, type ReactNode } from 'react';
import type { AdminCategory, ProductForm, ProductInput, Supplier } from '@sampath/api';
import { cleanAliases, t, validateProduct, type Lang } from '@sampath/shared';

export interface ProductFormPageProps {
  lang: Lang;
  /** null when creating. */
  data: ProductForm | null;
  /** Distinct photos already saved. */
  photos: number;
  categories: AdminCategory[];
  suppliers: Supplier[];
  busy: boolean;
  /** A CatalogueError code from the server, or null. */
  error: string | null;
  saved: boolean;
  onSave: (p: ProductInput) => void;
  backHref: string;
  photoSlot: ReactNode;
}
interface SizeRow { id?: string; size_label: string; mrp: string; price: string; sku: string; barcode: string; max_qty?: number; sort?: number }
const blankSize = (): SizeRow => ({ size_label: '', mrp: '', price: '', sku: '', barcode: '' });
const field = 'min-h-tap w-full rounded-image border border-chipBorder bg-white px-2';

/** Design A5: create or edit a product with its names, sizes, suppliers and photos. */
export function ProductFormPage(p: ProductFormPageProps) {
  const c = t(p.lang).admin.catalogue;
  const f = c.form;
  const err = c.err as Record<string, string>;
  const d = p.data;
  const [nameTa, setNameTa] = useState(d?.product.name_ta ?? '');
  const [nameEn, setNameEn] = useState(d?.product.name_en ?? '');
  const [brand, setBrand] = useState(d?.product.brand ?? '');
  const [category, setCategory] = useState<string>(d?.product.category_id != null ? String(d.product.category_id) : '');
  const [shelf, setShelf] = useState(d?.product.shelf ?? '');
  const [description, setDescription] = useState(d?.product.description ?? '');
  const [aliases, setAliases] = useState((d?.product.aliases ?? []).join(', '));
  const [inApp, setInApp] = useState(d?.product.in_delivery ?? false);
  const [daily, setDaily] = useState(d?.product.daily_price ?? false);
  const [sizes, setSizes] = useState<SizeRow[]>(d ? d.variants.map((v) => ({ id: v.id, size_label: v.size_label, mrp: String(v.mrp), price: String(v.price), sku: v.sku ?? '', barcode: v.barcode ?? '', max_qty: v.max_qty, sort: v.sort })) : [blankSize()]);
  const [sups, setSups] = useState<{ id: string; is_main: boolean }[]>(d ? d.suppliers.map((s) => ({ id: String(s.id), is_main: s.is_main })) : [{ id: '', is_main: true }]);
  const [problems, setProblems] = useState<string[]>([]);

  const setSize = (i: number, patch: Partial<SizeRow>) => setSizes((a) => a.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const canShow = p.photos >= 2;

  const save = () => {
    const supplierList = sups.filter((s) => s.id !== '').map((s) => ({ id: Number(s.id), is_main: s.is_main }));
    const variants = sizes.map((z, i) => ({ ...(z.id ? { id: z.id } : {}), size_label: z.size_label.trim(), mrp: Number(z.mrp), price: Number(z.price), sku: z.sku.trim() || null, barcode: z.barcode.trim() || null,
      ...(z.max_qty ? { max_qty: z.max_qty } : {}), sort: z.sort ?? i }));
    const found = validateProduct({ name_ta: nameTa, name_en: nameEn, category_id: category === '' ? null : Number(category), in_delivery: inApp, photos: p.photos, suppliers: supplierList, variants });
    setProblems(found);
    if (found.length > 0) return;
    p.onSave({ ...(d ? { id: d.product.id } : {}), name_ta: nameTa.trim(), name_en: nameEn.trim(), brand: brand.trim() || null, aliases: cleanAliases(aliases.split(',')), category_id: category === '' ? null : Number(category),
      description: description.trim() || null, shelf: shelf.trim() || null, in_delivery: inApp, daily_price: daily, suppliers: supplierList, variants });
  };

  const shown = [...problems, ...(p.error && !problems.includes(p.error) ? [p.error] : [])];
  const catName = (x: AdminCategory) => (p.lang === 'ta' ? x.name_ta : x.name_en);
  return (
    <div className="mx-auto max-w-4xl p-5">
      <a href={p.backHref} className="text-shopGreen">‹ {f.back}</a>
      <h1 className="mt-1 text-section font-extrabold">{d ? f.editTitle : f.newTitle}</h1>
      {d ? <p className="text-small text-textMuted">{f.lastChanged.replace('{date}', d.product.updated_at.slice(0, 10))}</p> : null}

      <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <label className="flex flex-col">{f.nameTa}<input aria-label={f.nameTa} className={field} value={nameTa} onChange={(e) => setNameTa(e.target.value)} /></label>
        <label className="flex flex-col">{f.nameEn}<input aria-label={f.nameEn} className={field} value={nameEn} onChange={(e) => setNameEn(e.target.value)} /></label>
        <label className="flex flex-col">{f.brand}<input aria-label={f.brand} className={field} value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
        <label className="flex flex-col">{f.category}
          <select aria-label={f.category} className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{f.noCategory}</option>
            {p.categories.map((x) => <option key={x.id} value={x.id}>{`${x.parent_id ? '— ' : ''}${catName(x)}`}</option>)}
          </select>
        </label>
        <label className="flex flex-col">{f.shelf}<input aria-label={f.shelf} className={field} value={shelf} onChange={(e) => setShelf(e.target.value)} /></label>
        <label className="flex flex-col">{f.aliases}<input aria-label={f.aliases} className={field} value={aliases} onChange={(e) => setAliases(e.target.value)} /></label>
      </div>
      <label className="mt-3 flex flex-col">{f.description}<textarea aria-label={f.description} rows={2} className="rounded-image border border-chipBorder p-2" value={description} onChange={(e) => setDescription(e.target.value)} /></label>

      <h2 className="mt-4 font-extrabold">{f.sizes}</h2>
      <div className="flex flex-col gap-2">
        {sizes.map((z, i) => (
          <div key={z.id ?? i} className="grid items-end gap-2 rounded-card bg-white p-2" style={{ gridTemplateColumns: '1.2fr 1fr 1fr 1.2fr 1.2fr auto' }}>
            <label className="flex flex-col text-small">{f.size}<input aria-label={`${f.size} ${i + 1}`} className={field} value={z.size_label} onChange={(e) => setSize(i, { size_label: e.target.value })} /></label>
            <label className="flex flex-col text-small">{f.mrp}<input aria-label={`${f.mrp} ${i + 1}`} inputMode="decimal" className={field} value={z.mrp} onChange={(e) => setSize(i, { mrp: e.target.value })} /></label>
            <label className="flex flex-col text-small">{f.price}<input aria-label={`${f.price} ${i + 1}`} inputMode="decimal" className={field} value={z.price} onChange={(e) => setSize(i, { price: e.target.value })} /></label>
            <label className="flex flex-col text-small">{f.sku}<input aria-label={`${f.sku} ${i + 1}`} className={field} value={z.sku} onChange={(e) => setSize(i, { sku: e.target.value })} /></label>
            <label className="flex flex-col text-small">{f.barcode}<input aria-label={`${f.barcode} ${i + 1}`} className={field} value={z.barcode} onChange={(e) => setSize(i, { barcode: e.target.value })} /></label>
            <button type="button" aria-label={f.removeSize.replace('{n}', String(i + 1))} className="min-h-tap min-w-tap text-kumkum" onClick={() => setSizes((a) => a.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" className="mt-2 min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen" onClick={() => setSizes((a) => [...a, blankSize()])}>{f.addSize}</button>

      <h2 className="mt-4 font-extrabold">{f.suppliers}</h2>
      <div className="flex flex-col gap-2">
        {sups.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-3">
            <select aria-label={f.chooseSupplier} className={field + ' max-w-xs'} value={s.id} onChange={(e) => setSups((a) => a.map((x, j) => (j === i ? { ...x, id: e.target.value } : x)))}>
              <option value="">{f.chooseSupplier}</option>
              {p.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <label className="flex min-h-tap items-center gap-1"><input type="radio" name="main" aria-label={f.mainSupplier} checked={s.is_main} onChange={() => setSups((a) => a.map((x, j) => ({ ...x, is_main: j === i })))} />{f.mainSupplier}</label>
            <button type="button" aria-label={f.removeSupplier.replace('{name}', p.suppliers.find((x) => String(x.id) === s.id)?.name ?? String(i + 1))} className="min-h-tap min-w-tap text-kumkum" onClick={() => setSups((a) => a.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" className="mt-2 min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen" onClick={() => setSups((a) => [...a, { id: '', is_main: false }])}>{f.addSupplier}</button>

      <div className="mt-4 flex flex-col gap-1">
        <label className="flex min-h-tap items-center gap-2"><input type="checkbox" aria-label={f.inApp} checked={inApp} disabled={!canShow && !inApp} onChange={(e) => setInApp(e.target.checked)} />{f.inApp}</label>
        {!canShow ? <span className="text-small text-textMuted">{f.needPhotos}</span> : null}
        <label className="flex min-h-tap items-center gap-2"><input type="checkbox" aria-label={f.daily} checked={daily} onChange={(e) => setDaily(e.target.checked)} />{f.daily}</label>
      </div>

      <div className="mt-4">{p.photoSlot}</div>

      {shown.length > 0 ? <div role="alert" className="mt-3 font-semibold text-kumkum">{shown.map((k) => <div key={k}>{err[k] ?? err.unknown}</div>)}</div> : null}
      {p.saved && shown.length === 0 ? <p className="mt-3 font-bold text-shopGreen">{f.saved}</p> : null}
      <button type="button" disabled={p.busy} className="mt-4 min-h-tap rounded-button bg-shopGreen px-6 font-semibold text-white disabled:opacity-40" onClick={save}>{f.save}</button>
    </div>
  );
}
