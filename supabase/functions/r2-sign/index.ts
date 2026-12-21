// Signed upload URLs for product photos (M4.1). Owner only. R2 keys stay here, never in app code.
// Secrets (set in the Supabase dashboard, OQ-44): R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BASE.
import { handleSign } from './core.ts';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

const roleOf = (req: Request): string | undefined => {
  try {
    const t = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '').split('.')[1];
    if (!t) return undefined;
    // The gateway has already verified the signature (verify_jwt is on); we only read the role claim.
    const b = t.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b.padEnd(b.length + ((4 - (b.length % 4)) % 4), '='))).user_role;
  } catch { return undefined; }
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method' });
  let body: { productId?: string; contentType?: string } = {};
  try { body = await req.json(); } catch { /* handled as a bad request below */ }
  const r = await handleSign({ role: roleOf(req), productId: body.productId ?? '', contentType: body.contentType ?? '' }, {
    accountId: Deno.env.get('R2_ACCOUNT_ID') ?? '', bucket: Deno.env.get('R2_BUCKET') ?? '', accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') ?? '',
    secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') ?? '', publicBase: Deno.env.get('R2_PUBLIC_BASE') ?? '', now: () => new Date(), uuid: () => crypto.randomUUID(),
  });
  return json(r.status, r.status === 200 ? { urls: r.urls, expiresIn: r.expiresIn } : { error: r.error });
});
