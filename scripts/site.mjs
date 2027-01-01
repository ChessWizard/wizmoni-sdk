#!/usr/bin/env node
/** Builds the gallery into dist-site, ready for any web server: `npm run site`. */
import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { cssText } from './css-text.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FROM = 'examples/gallery';
const TO = 'dist-site';

/** How esbuild makes the gallery, for the site and while developing. */
export function gallery({ isDev = false } = {}) {
  return {
    absWorkingDir: ROOT,
    entryPoints: { gallery: `${FROM}/main.ts`, stage: `${FROM}/stage.ts`, wall: `${FROM}/wall.ts` },
    outdir: isDev ? FROM : TO,
    chunkNames: 'shared-[hash]',
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    minify: !isDev,
    sourcemap: isDev ? 'inline' : false,
    alias: { '@wizmoni/sdk/chat': './src/chat.ts', '@wizmoni/sdk/demo': './src/demo.ts' },
    plugins: [cssText],
    define: { __SDK_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
    logLevel: 'warning',
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(join(ROOT, TO), { recursive: true });
  await build(gallery());
  for (const file of ['index.html', 'stage.html', 'wall.html', 'gallery.css', 'stage.css']) await cp(join(ROOT, FROM, file), join(ROOT, TO, file));
  await cp(join(ROOT, 'docs/assets/icon.svg'), join(ROOT, TO, 'icon.svg'));
  console.log(`The gallery is in ${TO}.`);
}
