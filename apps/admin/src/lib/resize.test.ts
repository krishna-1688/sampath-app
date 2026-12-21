import { describe, expect, it, vi } from 'vitest';
import { fitSize, makeProductImages, ResizeError, THUMB_LONG, DETAIL_LONG } from './resize';

describe('fitSize', () => {
  it('keeps the aspect ratio so the long side is the target (landscape, portrait, square)', () => {
    expect(fitSize(4000, 3000, 800)).toEqual({ width: 800, height: 600 });
    expect(fitSize(3000, 4000, 800)).toEqual({ width: 600, height: 800 });
    expect(fitSize(3000, 3000, 300)).toEqual({ width: 300, height: 300 });
  });
  it('never makes a small picture bigger', () => {
    expect(fitSize(200, 100, 800)).toEqual({ width: 200, height: 100 });
  });
  it('never rounds a side to zero', () => {
    expect(fitSize(10000, 10, 300)).toEqual({ width: 300, height: 1 });
  });
});

describe('makeProductImages (M4.2)', () => {
  const blob = (n: string) => new Blob([n], { type: 'image/webp' });
  const ports = (w: number, h: number) => ({
    decode: vi.fn(async () => ({ width: w, height: h })),
    encode: vi.fn(async (_b: unknown, width: number, height: number) => blob(`${width}x${height}`)),
  });
  it('gives a 300 px thumb and an 800 px detail as WebP', async () => {
    const p = ports(4000, 3000);
    const r = await makeProductImages(new Blob(['x']), p);
    expect(THUMB_LONG).toBe(300);
    expect(DETAIL_LONG).toBe(800);
    expect(p.encode.mock.calls.map((c) => [c[1], c[2]])).toEqual([[300, 225], [800, 600]]);
    expect(r.thumb.type).toBe('image/webp');
    expect(r.detail.type).toBe('image/webp');
  });
  it('a picture that cannot be read is refused with a clear error', async () => {
    const p = { decode: vi.fn(async () => { throw new Error('bad'); }), encode: vi.fn() };
    await expect(makeProductImages(new Blob(['x']), p)).rejects.toMatchObject({ code: 'decode_failed' });
    await expect(makeProductImages(new Blob(['x']), p)).rejects.toBeInstanceOf(ResizeError);
    expect(p.encode).not.toHaveBeenCalled();
  });
  it('a file that is not a picture is refused before decoding', async () => {
    const p = ports(1, 1);
    await expect(makeProductImages(new Blob(['x'], { type: 'application/pdf' }), p)).rejects.toMatchObject({ code: 'not_image' });
    expect(p.decode).not.toHaveBeenCalled();
  });
  it('an encoder that cannot make WebP is reported', async () => {
    const p = { decode: async () => ({ width: 10, height: 10 }), encode: async () => new Blob(['x'], { type: 'image/png' }) };
    await expect(makeProductImages(new Blob(['x'], { type: 'image/jpeg' }), p)).rejects.toMatchObject({ code: 'no_webp' });
  });
});
