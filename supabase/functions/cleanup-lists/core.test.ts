// Deno copy of the core's key rules (run with `deno test supabase/functions/cleanup-lists`; Deno is not installed here, so
// the same cases run under Vitest in packages/api/test/cleanup-lists.test.ts).
import { assertEquals } from 'jsr:@std/assert@1';
import { runCleanup } from './core.ts';

Deno.test('a failed file keeps its row', async () => {
  const kept: string[][] = [];
  const r = await runCleanup({
    due: async () => [{ id: '1', path: 'a' }, { id: '2', path: 'b' }],
    removeFiles: async () => ({ failed: ['b'] }),
    done: async (ids) => { kept.push(ids); return ids.length; },
  });
  assertEquals(kept, [['1']]);
  assertEquals(r, { found: 2, removed: 1, failed: 1 });
});
