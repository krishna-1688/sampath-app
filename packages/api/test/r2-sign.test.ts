// M4.1: the pure part of the r2-sign function.
import { describe, it, expect } from 'vitest';
import { presign, handleSign, type SignConfig } from '../../../supabase/functions/r2-sign/core';

describe('presign (SigV4)', () => {
  it('matches the published AWS example for a presigned GET', async () => {
    const url = await presign({ method: 'GET', host: 'examplebucket.s3.amazonaws.com', path: '/test.txt', region: 'us-east-1', accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', expires: 86400, now: new Date('2013-05-24T00:00:00Z') });
    expect(new URL(url).searchParams.get('X-Amz-Signature')).toBe('aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
    expect(url.startsWith('https://examplebucket.s3.amazonaws.com/test.txt?')).toBe(true);
  });
  it('encodes each path segment but keeps the slashes', async () => {
    const url = await presign({ method: 'PUT', host: 'h.example', path: '/b/products/p 1/a.webp', region: 'auto', accessKeyId: 'k', secretAccessKey: 's', expires: 60, now: new Date('2027-01-01T00:00:00Z') });
    expect(new URL(url).pathname).toBe('/b/products/p%201/a.webp');
  });
});

describe('handleSign (M4.1)', () => {
  const cfg: SignConfig = { accountId: 'acc', bucket: 'shop', accessKeyId: 'k', secretAccessKey: 's', publicBase: 'https://img.example.com', now: () => new Date('2027-01-04T05:00:00Z'), uuid: (() => { let n = 0; return () => `u${++n}`; })() };
  const body = { productId: 'prod-1', contentType: 'image/webp' };

  it('the owner gets a thumb URL and a detail URL for the product, valid at most 10 minutes', async () => {
    const r = await handleSign({ role: 'owner', ...body }, cfg);
    expect(r.status).toBe(200);
    if (r.status !== 200) return;
    expect(r.urls.map((u) => u.kind)).toEqual(['thumb', 'detail']);
    expect(r.urls[0]!.key).toBe('products/prod-1/u1-thumb.webp');
    expect(r.urls[1]!.key).toBe('products/prod-1/u2-detail.webp');
    const q = new URL(r.urls[0]!.uploadUrl);
    expect(q.host).toBe('acc.r2.cloudflarestorage.com');
    expect(q.pathname).toBe('/shop/products/prod-1/u1-thumb.webp');
    expect(Number(q.searchParams.get('X-Amz-Expires'))).toBeLessThanOrEqual(600);
    expect(r.urls[0]!.publicUrl).toBe('https://img.example.com/products/prod-1/u1-thumb.webp');
  });
  it('anyone who is not the owner is refused', async () => {
    for (const role of ['customer', 'billing', 'picker', 'rider', undefined]) expect((await handleSign({ role, ...body }, cfg)).status).toBe(403);
  });
  it('a missing or odd product id is a bad request, and so is any type other than image/webp', async () => {
    expect((await handleSign({ role: 'owner', productId: '', contentType: 'image/webp' }, cfg)).status).toBe(400);
    expect((await handleSign({ role: 'owner', productId: '../x', contentType: 'image/webp' }, cfg)).status).toBe(400);
    expect((await handleSign({ role: 'owner', productId: 'a/b', contentType: 'image/webp' }, cfg)).status).toBe(400);
    expect((await handleSign({ role: 'owner', productId: 'prod-1', contentType: 'image/jpeg' }, cfg)).status).toBe(400);
  });
  it('without storage settings it says so instead of failing oddly', async () => {
    expect((await handleSign({ role: 'owner', ...body }, { ...cfg, accessKeyId: '' })).status).toBe(500);
  });
});
