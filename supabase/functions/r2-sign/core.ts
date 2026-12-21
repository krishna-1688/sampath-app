// Pure logic of r2-sign (M4.1): AWS Signature V4 presigned URLs for Cloudflare R2 (S3 compatible) and the access rules.
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hmac = async (key: ArrayBuffer | Uint8Array, data: string) => {
  const k = await crypto.subtle.importKey('raw', key as ArrayBuffer, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
};
const uriEncode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export interface PresignInput {
  method: 'GET' | 'PUT'; host: string; path: string; region: string; accessKeyId: string; secretAccessKey: string; expires: number; now: Date;
}
/** A presigned URL with only the host header signed, so the browser can PUT any body with any content type allowed by the bucket. */
export async function presign(i: PresignInput): Promise<string> {
  const stamp = i.now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // 20130524T000000Z
  const date = stamp.slice(0, 8);
  const scope = `${date}/${i.region}/s3/aws4_request`;
  const canonicalPath = i.path.split('/').map(uriEncode).join('/');
  const params: [string, string][] = [['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'], ['X-Amz-Credential', `${i.accessKeyId}/${scope}`], ['X-Amz-Date', stamp], ['X-Amz-Expires', String(i.expires)], ['X-Amz-SignedHeaders', 'host']];
  const query = params.map(([k, v]) => `${uriEncode(k)}=${uriEncode(v)}`).sort().join('&');
  const canonical = [i.method, canonicalPath, query, `host:${i.host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, await sha256(canonical)].join('\n');
  let k = await hmac(enc.encode(`AWS4${i.secretAccessKey}`), date);
  for (const part of [i.region, 's3', 'aws4_request']) k = await hmac(k, part);
  const sig = hex(await hmac(k, toSign));
  return `https://${i.host}${canonicalPath}?${query}&X-Amz-Signature=${sig}`;
}

export interface SignConfig { accountId: string; bucket: string; accessKeyId: string; secretAccessKey: string; publicBase: string; now: () => Date; uuid: () => string }
export interface SignRequest { role: string | undefined; productId: string; contentType: string }
export type SignResult =
  | { status: 200; urls: { kind: 'thumb' | 'detail'; key: string; uploadUrl: string; publicUrl: string }[]; expiresIn: number }
  | { status: 400 | 403 | 500; error: string };

export const SIGN_TTL_SECONDS = 600;

export async function handleSign(r: SignRequest, c: SignConfig): Promise<SignResult> {
  if (r.role !== 'owner') return { status: 403, error: 'not_allowed' };
  if (!/^[A-Za-z0-9-]{1,64}$/.test(r.productId ?? '')) return { status: 400, error: 'bad_product' };
  if (r.contentType !== 'image/webp') return { status: 400, error: 'bad_content_type' };
  if (!c.accountId || !c.bucket || !c.accessKeyId || !c.secretAccessKey) return { status: 500, error: 'storage_not_configured' };
  const urls: { kind: 'thumb' | 'detail'; key: string; uploadUrl: string; publicUrl: string }[] = [];
  for (const kind of ['thumb', 'detail'] as const) {
    const key = `products/${r.productId}/${c.uuid()}-${kind}.webp`;
    const uploadUrl = await presign({ method: 'PUT', host: `${c.accountId}.r2.cloudflarestorage.com`, path: `/${c.bucket}/${key}`, region: 'auto',
      accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, expires: SIGN_TTL_SECONDS, now: c.now() });
    urls.push({ kind, key, uploadUrl, publicUrl: `${c.publicBase.replace(/\/$/, '')}/${key}` });
  }
  return { status: 200, urls, expiresIn: SIGN_TTL_SECONDS };
}
