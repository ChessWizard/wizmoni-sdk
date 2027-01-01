#!/usr/bin/env node
/** Shows how much of the package reaches a browser, and fails when a file grows over its limit. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { build } from 'esbuild';

/** In kB after gzip. Raise one only on purpose. */
const LIMITS = {
  'the script (dist/cdn/chat.js)': { file: 'dist/cdn/chat.js', most: 62 },
  'the simulator, which only a console loads (dist/cdn/lab.js)': { file: 'dist/cdn/lab.js', most: 64 },
  'what this version can do, for a console (dist/manifest.json)': { file: 'dist/manifest.json', most: 60 },
  'the chat in your own bundle': { code: "export { createChat } from './dist/chat.js'", most: 61 },
  'only the client, for a chat of your own': { code: "export { ChatClient } from './dist/chat.js'", most: 12 },
  'only useChat()': { code: "export { useChat } from './dist/react.js'", most: 12 },
  'useChat() and MessageText': { code: "export { MessageText, useChat } from './dist/react.js'", most: 16 },
};

const root = new URL('..', import.meta.url);
const kB = (bytes) => (bytes / 1000).toFixed(1);

async function contentOf({ file, code }) {
  if (file) return readFileSync(new URL(file, root));
  const { outputFiles } = await build({ stdin: { contents: code, resolveDir: fileURLToPath(root) }, bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, external: ['react', 'react-dom'], alias: { '@wizmoni/sdk/chat': fileURLToPath(new URL('dist/chat.js', root)) }, tsconfigRaw: {}, logOverride: { 'ignored-bare-import': 'silent' } });
  return outputFiles[0].contents;
}

let tooLarge = 0;
for (const [what, limit] of Object.entries(LIMITS)) {
  const content = await contentOf(limit);
  const size = gzipSync(content, { level: 9 }).length;
  const fits = size <= limit.most * 1000;
  if (!fits) tooLarge += 1;
  console.log(`${fits ? '✓' : '✗'} ${what}: ${kB(size)} kB gzip, ${kB(brotliCompressSync(content).length)} kB brotli (at most ${limit.most} kB gzip)`);
}
if (tooLarge) process.exit(1);
