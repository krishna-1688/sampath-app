import { useState } from 'react';
import { t, type Lang } from '@sampath/shared';

export interface PhotoRow { id: number; variant_id: string | null; kind: 'thumb' | 'detail'; url: string; sort: number }
export interface PhotoUploaderProps {
  lang: Lang;
  /** null until the product is saved. */
  productId: string | null;
  images: PhotoRow[];
  sizes: { id: string; size_label: string }[];
  upload: (file: File) => Promise<{ thumbUrl: string; detailUrl: string }>;
  onAdd: (variantId: string | null, thumbUrl: string, detailUrl: string) => Promise<void>;
  onDelete: (firstRowId: number) => Promise<void>;
  /** The first row id of each photo, in the new order. */
  onReorder: (firstRowIds: number[]) => Promise<void>;
}

/** Photos of a product: one photo = a thumb row + a detail row. Shows the thumbs. */
export function PhotoUploader(p: PhotoUploaderProps) {
  const s = t(p.lang).admin.catalogue.photos as Record<string, string>;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forSize, setForSize] = useState('');
  if (!p.productId) return <p>{s.saveFirst}</p>;

  const photos = p.images.filter((i) => i.kind === 'thumb').sort((a, b) => a.sort - b.sort || a.id - b.id);
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { const c = (e as { code?: string }).code; setError(c && s[c] ? s[c]! : s.failed!); } finally { setBusy(false); }
  };
  const pickFile = (file: File | undefined) => file && run(async () => {
    const r = await p.upload(file);
    await p.onAdd(forSize || null, r.thumbUrl, r.detailUrl);
  });

  return (
    <section aria-label={t(p.lang).admin.catalogue.form.photos} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {photos.map((ph, i) => (
          <figure key={ph.id} className="relative w-28 rounded-image bg-white p-1">
            <img src={ph.url} alt={String(i + 1)} className="h-28 w-full rounded-image object-cover" />
            <div className="flex justify-between">
              {i > 0 ? <button type="button" disabled={busy} aria-label={s.moveUp!.replace('{n}', String(i + 1))} className="min-h-tap min-w-tap" onClick={() => void run(() => p.onReorder(move(photos.map((x) => x.id), i)))}>◀</button> : <span />}
              <button type="button" disabled={busy} aria-label={s.remove!.replace('{n}', String(i + 1))} className="min-h-tap min-w-tap text-kumkum" onClick={() => void run(() => p.onDelete(ph.id))}>✕</button>
            </div>
          </figure>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {p.sizes.length > 0 ? (
          <label className="flex items-center gap-2">{s.forSize}
            <select aria-label={s.forSize} className="min-h-tap rounded-image border border-chipBorder px-2" value={forSize} onChange={(e) => setForSize(e.target.value)}>
              <option value="">{s.allSizes}</option>
              {p.sizes.map((z) => <option key={z.id} value={z.id}>{z.size_label}</option>)}
            </select>
          </label>
        ) : null}
        <label className="flex min-h-tap cursor-pointer items-center rounded-button border border-shopGreen px-3 font-semibold text-shopGreen">
          {busy ? s.uploading : s.add}
          <input aria-label={s.add} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
      {error ? <p role="alert" className="font-semibold text-kumkum">{error}</p> : null}
    </section>
  );
}

/** Moves the photo at index i one place earlier. */
function move(ids: number[], i: number): number[] {
  const a = [...ids];
  [a[i - 1], a[i]] = [a[i]!, a[i - 1]!];
  return a;
}
