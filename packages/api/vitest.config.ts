import { defineConfig } from 'vitest/config';

// Each integration file boots its own in-process Postgres. One file at a time, so the
// 150 ms-per-call speed check in api.test.ts measures the query and not CPU contention.
export default defineConfig({ test: { fileParallelism: false, testTimeout: 30_000 } });
