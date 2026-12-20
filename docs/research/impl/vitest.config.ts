import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@sampath/shared': fileURLToPath(new URL('./packages/shared/src/index.ts', import.meta.url)),
      '@sampath/api': fileURLToPath(new URL('./packages/api/src/index.ts', import.meta.url)),
    },
  },
  test: { include: ['packages/*/test/**/*.test.ts'], testTimeout: 30_000 },
});
