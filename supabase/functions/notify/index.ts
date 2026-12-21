// Sends the push messages for order events (M13.2). Woken by the database (pg_net) after an event; needs the service role.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { deliver, type ClaimItem } from './core.ts';
import texts from './texts.json' with { type: 'json' };

const EXPO = 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req) => {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if (req.headers.get('authorization') !== `Bearer ${key}`) return new Response('forbidden', { status: 403 });
  const sb: any = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('notify_claim', { p_limit: 50 });
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  const result = await deliver((data ?? []) as ClaimItem[], texts as any, {
    send: async (messages) => {
      const res = await fetch(EXPO, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(messages) });
      if (!res.ok) throw new Error(`expo ${res.status}`);
      return (await res.json()).data;
    },
    dropTokens: async (tokens) => { await sb.rpc('drop_device_tokens', { p_tokens: tokens }); },
  });
  return new Response(JSON.stringify(result), { headers: { 'content-type': 'application/json' } });
});
