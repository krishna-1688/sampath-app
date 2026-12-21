// M4.5: resize a photo, get signed addresses from r2-sign, and PUT both pictures to R2. Saving the rows is the caller's job,
// and only after this succeeds, so a failed upload leaves nothing behind.
export class UploadError extends Error {
  constructor(public code: string) { super(code); this.name = 'UploadError'; }
}
export interface SignedPair { urls: { kind: 'thumb' | 'detail'; key: string; uploadUrl: string; publicUrl: string }[] }
export interface UploadPorts {
  resize(file: Blob): Promise<{ thumb: Blob; detail: Blob }>;
  sign(productId: string): Promise<SignedPair>;
  put(url: string, body: Blob): Promise<void>;
}

export async function uploadProductPhoto(file: Blob, productId: string, p: UploadPorts): Promise<{ thumbUrl: string; detailUrl: string }> {
  let pics: { thumb: Blob; detail: Blob };
  try { pics = await p.resize(file); } catch (e) { throw new UploadError((e as { code?: string }).code ?? 'failed'); }
  let signed: SignedPair;
  try { signed = await p.sign(productId); } catch (e) { throw new UploadError(e instanceof UploadError ? e.code : (e as { code?: string }).code ?? 'failed'); }
  const thumb = signed.urls.find((u) => u.kind === 'thumb');
  const detail = signed.urls.find((u) => u.kind === 'detail');
  if (!thumb || !detail) throw new UploadError('failed');
  try {
    await p.put(thumb.uploadUrl, pics.thumb);
    await p.put(detail.uploadUrl, pics.detail);
  } catch { throw new UploadError('failed'); }
  return { thumbUrl: thumb.publicUrl, detailUrl: detail.publicUrl };
}

/** The real browser: PUT the WebP file; r2-sign is called through Supabase (the owner's login is sent along). */
export const browserPut = async (url: string, body: Blob): Promise<void> => {
  const res = await fetch(url, { method: 'PUT', body, headers: { 'content-type': 'image/webp' } });
  if (!res.ok) throw new Error(`put ${res.status}`);
};
