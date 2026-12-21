// Deno copy of the key rule (run with `deno test supabase/functions/r2-sign`; the full cases run under Vitest in packages/api/test/r2-sign.test.ts).
import { assertEquals } from 'jsr:@std/assert@1';
import { handleSign } from './core.ts';

Deno.test('non-owner is refused', async () => {
  const r = await handleSign({ role: 'customer', productId: 'p', contentType: 'image/webp' }, { accountId: 'a', bucket: 'b', accessKeyId: 'k', secretAccessKey: 's', publicBase: 'https://x', now: () => new Date(), uuid: () => 'u' });
  assertEquals(r.status, 403);
});
