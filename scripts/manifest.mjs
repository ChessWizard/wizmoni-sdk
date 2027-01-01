#!/usr/bin/env node
/** Writes dist/manifest.json: everything this version can do, for consoles that show it, set it up and try it out. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { rawText } from './css-text.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The manifest of the sources as they are now. */
export async function manifestOf(version) {
  const { outputFiles } = await build({ absWorkingDir: ROOT, entryPoints: ['src/manifest.ts'], bundle: true, format: 'esm', target: 'es2022', write: false, plugins: [rawText], define: { __SDK_VERSION__: JSON.stringify(version) }, logLevel: 'warning' });
  const { manifest } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  return manifest(version);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version } = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
  const manifest = await manifestOf(version);
  await mkdir(join(ROOT, 'dist'), { recursive: true });
  await writeFile(join(ROOT, 'dist/manifest.json'), JSON.stringify(manifest));
  const parts = manifest.products.flatMap((product) => product.parts.map((part) => `${product.id}/${part.id}`));
  console.log(`dist/manifest.json describes ${parts.join(', ')}`);
}
