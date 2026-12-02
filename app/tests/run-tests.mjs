import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const outFile = path.resolve('node_modules/.cache-proxima-test.mjs');
await build({
  entryPoints: { academia: 'tests/academia.test.ts', nuevos: 'tests/nuevos.test.ts', v3: 'tests/v3.test.ts', katas: 'tests/katas.test.ts', practica: 'tests/practica.test.ts', v4: 'tests/v4.test.ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: path.resolve('node_modules/.cache-proxima-test'),
  outExtension: { '.js': '.mjs' },
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  logLevel: 'error',
});
const res = spawnSync(process.execPath, ['--test', path.resolve('node_modules/.cache-proxima-test/academia.mjs'), path.resolve('node_modules/.cache-proxima-test/nuevos.mjs'), path.resolve('node_modules/.cache-proxima-test/v3.mjs'), path.resolve('node_modules/.cache-proxima-test/katas.mjs'), path.resolve('node_modules/.cache-proxima-test/practica.mjs'), path.resolve('node_modules/.cache-proxima-test/v4.mjs')], { stdio: 'inherit' });
process.exit(res.status ?? 0);
