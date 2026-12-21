// M4.2: turns any phone photo into a small thumb and a detail picture (WebP) in the browser, before upload.
export const THUMB_LONG = 300;
export const DETAIL_LONG = 800;
export const WEBP_QUALITY = 0.8;

export class ResizeError extends Error {
  constructor(public code: 'not_image' | 'decode_failed' | 'no_webp') { super(code); this.name = 'ResizeError'; }
}

/** Scales to the target long side, keeps the aspect ratio, and never enlarges. */
export function fitSize(w: number, h: number, long: number): { width: number; height: number } {
  const scale = Math.min(1, long / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

export interface ResizePorts {
  decode(file: Blob): Promise<{ width: number; height: number }>;
  encode(source: unknown, width: number, height: number): Promise<Blob>;
}

export async function makeProductImages(file: Blob, ports: ResizePorts): Promise<{ thumb: Blob; detail: Blob }> {
  if (file.type && !file.type.startsWith('image/')) throw new ResizeError('not_image');
  let dim: { width: number; height: number };
  try { dim = await ports.decode(file); } catch { throw new ResizeError('decode_failed'); }
  const make = async (long: number) => {
    const s = fitSize(dim.width, dim.height, long);
    const out = await ports.encode(file, s.width, s.height);
    if (out.type !== 'image/webp') throw new ResizeError('no_webp');
    return out;
  };
  return { thumb: await make(THUMB_LONG), detail: await make(DETAIL_LONG) };
}

/** The real browser: createImageBitmap (applies the photo's EXIF rotation) and a canvas. */
export const browserPorts: ResizePorts = (() => {
  const bitmaps = new WeakMap<Blob, ImageBitmap>();
  return {
    decode: async (file) => {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      bitmaps.set(file, bmp);
      return { width: bmp.width, height: bmp.height };
    },
    encode: async (source, width, height) => {
      const bmp = bitmaps.get(source as Blob);
      if (!bmp) throw new Error('not decoded');
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, width, height);
      return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/webp', WEBP_QUALITY));
    },
  };
})();
