import { useState } from 'react';
import { parseProductCsv, t, type ImportCategory, type ImportErrorCode, type ImportProduct, type ImportResult, type Lang } from '@sampath/shared';

export interface ImportPageProps {
  lang: Lang;
  categories: ImportCategory[];
  suppliers: { id: number; name: string }[];
  /** A server refusal, e.g. "unknown_category@3", or null. */
  error: string | null;
  doneCount: number | null;
  busy: boolean;
  onImport: (products: ImportProduct[]) => void;
  templateHref: string;
}

/** M4.8: add many products from a spreadsheet saved as CSV. All or nothing; every bad row is listed. */
export function ImportPage(p: ImportPageProps) {
  const c = t(p.lang).admin.catalogue;
  const s = c.imp as Record<string, string>;
  const [supplier, setSupplier] = useState('');
  const [text, setText] = useState<string | null>(null);
  const [local, setLocal] = useState<string | null>(null);

  const parsed: ImportResult | null = text === null ? null : parseProductCsv(text, { categories: p.categories, supplierId: supplier === '' ? 0 : Number(supplier) });
  const why = (code: ImportErrorCode) => s[code] ?? code;
  const serverMsg = p.error ? (() => { const [code, row] = p.error.split('@'); return `${(c.err as Record<string, string>)[code!] ?? s[code!] ?? (c.err as Record<string, string>).unknown}${row ? ` (${s.rowErr!.replace('{row}', row).replace('{why}', '').replace(/:\s*$/, '')})` : ''}`; })() : null;
  const alert = local ?? serverMsg;

  const run = () => {
    if (!parsed || parsed.errors.length > 0 || parsed.products.length === 0) return;
    if (supplier === '') return setLocal(s.chooseSupplier!);
    setLocal(null);
    p.onImport(parsed.products);
  };
  return (
    <div className="mx-auto max-w-3xl p-5">
      <h1 className="text-section font-extrabold">{s.title}</h1>
      <a href={p.templateHref} download className="text-shopGreen underline">{s.template}</a>
      <div className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col">{s.supplier}
          <select aria-label={s.supplier} className="min-h-tap rounded-image border border-chipBorder bg-white px-2" value={supplier} onChange={(e) => { setSupplier(e.target.value); setLocal(null); }}>
            <option value=""></option>
            {p.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col">{s.file}
          <input aria-label={s.file} type="file" accept=".csv,text/csv" className="min-h-tap" onChange={(e) => { const f = e.target.files?.[0]; setLocal(null); if (f) void f.text().then(setText); }} />
        </label>
      </div>

      {parsed?.errors.some((e) => e.code === 'bad_header' || e.code === 'no_rows') ? <p className="mt-3 font-semibold text-kumkum">{why(parsed.errors[0]!.code)}</p> : null}
      {parsed && parsed.errors.length > 0 && !parsed.errors.some((e) => e.code === 'bad_header' || e.code === 'no_rows') ? (
        <div className="mt-3">
          <p className="font-semibold">{s.nothingImported}</p>
          <ul className="mt-1 text-kumkum">{parsed.errors.map((e) => <li key={`${e.row}-${e.code}`}>{s.rowErr!.replace('{row}', String(e.row)).replace('{why}', why(e.code))}</li>)}</ul>
        </div>
      ) : null}
      {parsed && parsed.errors.length === 0 && parsed.products.length > 0 ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="font-bold">{s.preview!.replace('{n}', String(parsed.products.length))}</span>
          <button type="button" disabled={p.busy} className="min-h-tap rounded-button bg-shopGreen px-6 font-semibold text-white disabled:opacity-40" onClick={run}>{s.import}</button>
        </div>
      ) : null}
      {alert ? <p role="alert" className="mt-3 font-semibold text-kumkum">{alert}</p> : null}
      {p.doneCount !== null ? <p className="mt-3 font-bold text-shopGreen">{s.done!.replace('{n}', String(p.doneCount))}</p> : null}
    </div>
  );
}
