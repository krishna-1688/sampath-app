// Deletes list photos 60 days after delivery (M11.7). Called nightly by pg_cron (03:00 IST); needs the service role.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { runCleanup } from './core.ts';

Deno.serve(async (req) => {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  // Only the scheduler (which holds the service key) may run this.
  if (req.headers.get('authorization') !== `Bearer ${key}`) return new Response('forbidden', { status: 403 });
  const sb: any = createClient(url, key, { auth: { persistSession: false } });
  const result = await runCleanup({
    due: async () => {
      const { data, error } = await sb.rpc('lists_due_for_cleanup');
      if (error) throw error;
      return data ?? [];
    },
    removeFiles: async (paths) => {
      // Storage returns an error when a delete really fails; a file that is already gone is not an error, so its row can go too.
      const { error } = await sb.storage.from('lists').remove(paths);
      if (error) throw error;
      return { failed: [] };
    },
    done: async (ids) => {
      const { data, error } = await sb.rpc('lists_cleanup_done', { p_ids: ids });
      if (error) throw error;
      return data ?? 0;
    },
  });
  return new Response(JSON.stringify(result), { headers: { 'content-type': 'application/json' } });
});
