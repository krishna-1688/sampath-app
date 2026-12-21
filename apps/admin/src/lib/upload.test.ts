import { describe, expect, it, vi } from 'vitest';
import { uploadProductPhoto, UploadError } from './upload';

const urls = { urls: [{ kind: 'thumb', key: 'k1', uploadUrl: 'https://put/1', publicUrl: 'https://pub/1' }, { kind: 'detail', key: 'k2', uploadUrl: 'https://put/2', publicUrl: 'https://pub/2' }] };
const make = (over: Record<string, unknown> = {}) => ({
  resize: vi.fn(async () => ({ thumb: new Blob(['t'], { type: 'image/webp' }), detail: new Blob(['d'], { type: 'image/webp' }) })),
  sign: vi.fn(async () => urls as never),
  put: vi.fn<(url: string, body: Blob) => Promise<void>>(async () => undefined),
  ...over,
});

describe('uploadProductPhoto (M4.5)', () => {
  it('resizes, gets signed addresses, uploads both pictures and returns the public addresses', async () => {
    const p = make();
    const r = await uploadProductPhoto(new Blob(['x']), 'prod-1', p);
    expect(p.sign).toHaveBeenCalledWith('prod-1');
    expect(p.put.mock.calls.map((c) => c[0])).toEqual(['https://put/1', 'https://put/2']);
    expect(r).toEqual({ thumbUrl: 'https://pub/1', detailUrl: 'https://pub/2' });
  });
  it('a failed upload gives an error and no addresses (so no row is saved)', async () => {
    const p = make({ put: vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('403')) });
    await expect(uploadProductPhoto(new Blob(['x']), 'p', p)).rejects.toMatchObject({ code: 'failed' });
  });
  it('a resize problem keeps its reason, and nothing is signed', async () => {
    const p = make({ resize: vi.fn(async () => { const e = new Error('x'); (e as { code?: string }).code = 'decode_failed'; throw e; }) });
    await expect(uploadProductPhoto(new Blob(['x']), 'p', p)).rejects.toMatchObject({ code: 'decode_failed' });
    expect(p.sign).not.toHaveBeenCalled();
  });
  it('a signing refusal keeps its reason (not configured, not owner)', async () => {
    const p = make({ sign: vi.fn(async () => { throw new UploadError('storage_not_configured'); }) });
    await expect(uploadProductPhoto(new Blob(['x']), 'p', p)).rejects.toMatchObject({ code: 'storage_not_configured' });
    expect(p.put).not.toHaveBeenCalled();
  });
});
