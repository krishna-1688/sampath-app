// Builds the browser demo into apps/demo-web/dist: one ES module, PGlite's WebAssembly files, and the SQL it loads.
import { build } from 'esbuild';
import { mkdir, copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.join(here, 'build');
const pgDist = path.dirname(createRequire(import.meta.url).resolve('@electric-sql/pglite'));

await mkdir(path.join(out, 'sql'), { recursive: true });
await build({
  entryPoints: [path.join(here, 'src/main.ts')],
  bundle: true, format: 'esm', target: 'es2022', minify: true, outfile: path.join(out, 'app.js'),
  alias: { '@sampath/shared': path.join(root, 'packages/shared/src/index.ts'), '@sampath/api': path.join(root, 'packages/api/src/index.ts') },
  platform: 'browser', external: ['node:*'], // PGlite's package.json maps fs, path, zlib... to empty modules for browsers
  logLevel: 'info',
});
// The artifact host serves .wasm/.js/.txt only: ship the filesystem image gzipped + base64, the extension as base64, SQL as .txt.
await mkdir(path.join(out, 'data'), { recursive: true });
for (const f of ['pglite.wasm', 'initdb.wasm']) await copyFile(path.join(pgDist, f), path.join(out, f));
await writeFile(path.join(out, 'data/pglite-data.gz.b64.txt'), gzipSync(await readFile(path.join(pgDist, 'pglite.data')), { level: 9 }).toString('base64'));
await writeFile(path.join(out, 'data/pg_trgm.tar.gz.b64.txt'), (await readFile(path.join(pgDist, 'pg_trgm.tar.gz'))).toString('base64'));
const sql = path.join(root, 'supabase');
for (const f of ['test-support/supabase_stub.sql', 'migrations/0001_init.sql', 'migrations/0002_discovery.sql', 'seed_discovery.sql'])
  await copyFile(path.join(sql, f), path.join(out, 'sql', path.basename(f) + '.txt'));
await copyFile(path.join(here, 'index.html'), path.join(out, 'index.html'));
console.log('built', (await readdir(out)).join(' '));
