#!/usr/bin/env node
/**
 * Packs the package, installs the result in an empty folder and uses it from there the way others will:
 * `import`, `require`, the script file in a page, and the types under every way TypeScript looks for them.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const { name, version } = manifest;
const place = mkdtempSync(join(tmpdir(), 'wizmoni-sdk-'));
const installed = join(place, 'node_modules', name);
const problems = [];

function run(command, args, options = {}) {
  const { status, stdout, stderr, error } = spawnSync(command, args, { cwd: place, encoding: 'utf8', shell: process.platform === 'win32' && command === 'npm', ...options });
  if (error) throw error;
  return { ok: status === 0, output: `${stdout}${stderr}`.trim(), stdout };
}

function check(what, { ok, output }) {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) problems.push(`${what}\n${output}`);
}

function pathsIn(value) {
  if (typeof value === 'string') return value.startsWith('./') ? [value] : [];
  return Object.values(value ?? {}).flatMap(pathsIn);
}

function install() {
  const { ok, stdout, output } = run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', place], { cwd: ROOT });
  if (!ok) throw new Error(output);
  const [{ filename, files, size, unpackedSize }] = JSON.parse(stdout);
  mkdirSync(installed, { recursive: true });
  const unpacked = run('tar', ['-xzf', filename.replace(/^@/, '').replace('/', '-'), '--strip-components=1', '-C', installed]);
  if (!unpacked.ok) throw new Error(unpacked.output);
  mkdirSync(join(place, 'node_modules/@types'), { recursive: true });
  for (const other of ['react', 'react-dom', '@types/react', '@types/react-dom', '@types/node']) symlinkSync(join(ROOT, 'node_modules', other), join(place, 'node_modules', other), 'junction');
  writeFileSync(join(place, 'package.json'), '{ "private": true }\n');
  console.log(`${name}@${version}: ${files.length} files, ${Math.round(size / 1024)} kB packed, ${Math.round(unpackedSize / 1024)} kB on disk`);
  return files.map(({ path }) => path);
}

/** What the named files lead to: the code they load, the types they refer to and the maps of both. */
function reachedFrom(named, files) {
  const reached = new Set();
  const visit = (path) => {
    if (reached.has(path) || !files.includes(path)) return;
    reached.add(path);
    const isTypes = /\.d\.[cm]?ts$/.test(path);
    if (!isTypes && !/\.[cm]?js$/.test(path)) return;
    const text = readFileSync(join(installed, path), 'utf8');
    const beside = (other) => posix.join(posix.dirname(path), other);
    for (const [, other] of text.matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"](\.[^'"]+)['"]/g)) visit(beside(isTypes ? other.replace(/\.([cm]?)js$/, '.d.$1ts') : other));
    for (const [, map] of text.matchAll(/^\/\/# sourceMappingURL=(\S+)$/gm)) visit(beside(map));
  };
  named.forEach(visit);
  return reached;
}

function checkFiles(files) {
  const named = [...new Set(pathsIn({ ...manifest.exports, main: manifest.main, module: manifest.module, types: manifest.types, unpkg: manifest.unpkg, jsdelivr: manifest.jsdelivr, versions: manifest.typesVersions }))].map((path) => path.slice(2));
  const missing = [...named, 'LICENSE', 'README.md', 'CHANGELOG.md'].filter((path) => !files.includes(path));
  check('every file the package names is in it', { ok: !missing.length, output: `missing: ${missing.join(', ')}` });
  const reached = reachedFrom(named, files);
  const extra = files.filter((path) => !reached.has(path) && !/^(?:package\.json|LICENSE|README(?:\.\w+)?\.md|CHANGELOG\.md)$/.test(path));
  check('and nothing else', { ok: !extra.length, output: `not needed: ${extra.join(', ')}` });
}

const ENTRIES = Object.keys(manifest.exports).filter((entry) => !/\.\w+$/.test(entry)).map((entry) => `${name}${entry.slice(1)}`);

function checkModules() {
  const script = (load) => `const seen = {}; for (const entry of ${JSON.stringify(ENTRIES)}) seen[entry] = Object.keys(${load}).filter((key) => key !== 'default' && key !== 'module.exports' && key !== '__esModule').sort(); console.log(JSON.stringify(seen));`;
  writeFileSync(join(place, 'use.mjs'), script('await import(entry)'));
  writeFileSync(join(place, 'use.cjs'), script('require(entry)'));
  const esm = run(process.execPath, ['use.mjs']);
  const cjs = run(process.execPath, ['use.cjs']);
  check(`import works on Node ${process.versions.node}, without a page`, esm);
  check('require works too', cjs);
  if (esm.ok && cjs.ok) check('and both give the same', { ok: esm.stdout === cjs.stdout, output: `${esm.stdout}\n${cjs.stdout}` });
  if (esm.ok) for (const [entry, names] of Object.entries(JSON.parse(esm.stdout))) console.log(`    ${entry}: ${names.join(', ')}`);
}

const USE = `
import { Wizmoni, isApiError } from '@wizmoni/sdk';
import type { Answer } from '@wizmoni/sdk';
import { ChatClient, createChat } from '@wizmoni/sdk/chat';
import type { ChatTheme } from '@wizmoni/sdk/chat';
import '@wizmoni/sdk/element';
import { createDemo } from '@wizmoni/sdk/demo';
import { WizmoniChat, useChat } from '@wizmoni/sdk/react';
import { createElement } from 'react';

const wizmoni = new Wizmoni({ apiUrl: 'https://wizmoni.example.com', secretKey: 'wzsk_1' });
export const text: Promise<string> = wizmoni.bot('b1').ask('Hello').then((answer: Answer) => answer.text);
const theme: ChatTheme = { accent: '#0f766e' };
export const chat = createChat({ ...createDemo(), theme });
export const client: ChatClient | null = chat.client;
export const isBusy = (error: unknown): boolean => isApiError(error, 'conversation_busy');
export const element = createElement(WizmoniChat, { ...createDemo(), theme, onMessage: (message) => message.text });
export const useOwn = () => useChat({ apiUrl: '', bot: '', publishableKey: '' }).items.length;
// @ts-expect-error a theme only takes the parts it has
export const wrong: ChatTheme = { acccent: 'red' };
`;

const WAYS = {
  'node16 and nodenext, import': ['use.mts', { module: 'nodenext', moduleResolution: 'nodenext' }],
  'node16 and nodenext, require': ['use.cts', { module: 'nodenext', moduleResolution: 'nodenext' }],
  bundler: ['use.ts', { module: 'esnext', moduleResolution: 'bundler' }],
  'node10, for older projects': ['use.ts', { module: 'commonjs', moduleResolution: 'node10', esModuleInterop: true }],
};

function checkTypes() {
  const tsc = createRequire(join(ROOT, 'package.json')).resolve('typescript/bin/tsc');
  for (const [way, [file, options]] of Object.entries(WAYS)) {
    writeFileSync(join(place, file), USE);
    writeFileSync(join(place, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'es2022', lib: ['es2022', 'dom', 'dom.iterable'], strict: true, noEmit: true, types: [], ...options }, files: [file] }));
    check(`the types are found with ${way}`, run(process.execPath, [tsc, '-p', '.']));
  }
}

async function checkScript() {
  const { JSDOM, VirtualConsole } = await import('jsdom');
  const code = readFileSync(join(installed, 'dist/cdn/chat.js'), 'utf8');
  const asked = [];
  const window = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://shop.example.com/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole() }).window;
  window.fetch = (address) => {
    asked.push(String(address));
    return new Promise(() => undefined);
  };
  const script = window.document.createElement('script');
  for (const [key, value] of Object.entries({ 'data-api-url': 'https://wizmoni.example.com', 'data-bot': 'b1', 'data-publishable-key': 'wzpk_1' })) script.setAttribute(key, value);
  script.textContent = code;
  window.document.head.append(script);
  for (let tries = 0; !asked.length && tries < 50; tries += 1) await new Promise((resolve) => setTimeout(resolve, 20));
  const facts = { version: window.Wizmoni?.VERSION, chats: window.document.querySelectorAll('wizmoni-chat').length, asked };
  const ok = facts.version === version && facts.chats === 1 && asked[0] === 'https://wizmoni.example.com/v1/chat/b1/config';
  check('the script puts a chat on a page', { ok, output: JSON.stringify(facts) });
}

/** What a console of wizmoni does: it reads the manifest, loads the script and the simulator into a page and talks with it through a port. */
async function checkLab() {
  const { JSDOM, VirtualConsole } = await import('jsdom');
  const said = JSON.parse(readFileSync(join(installed, 'dist/manifest.json'), 'utf8'));
  const window = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://shop.example.com/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole() }).window;
  for (const file of [said.script, said.lab]) window.document.head.append(Object.assign(window.document.createElement('script'), { textContent: readFileSync(join(installed, file), 'utf8') }));
  const { port1, port2 } = new MessageChannel();
  const heard = new Promise((resolve) => (port1.onmessage = ({ data }) => resolve(data)));
  window.WizmoniLab?.start(port2);
  const news = await Promise.race([heard, new Promise((resolve) => setTimeout(() => resolve(null), 2_000))]);
  port1.close();
  window.close();
  const parts = said.products.map((product) => [product.id, product.parts.map((part) => part.id).sort()]);
  const ready = Object.entries(news?.products ?? {}).map(([id, names]) => [id, [...names].sort()]);
  check('the simulator starts and has every part of the manifest', { ok: said.version === version && news?.version === version && JSON.stringify(parts) === JSON.stringify(ready), output: JSON.stringify({ said: said.version, news }) });
}

if (!existsSync(join(ROOT, 'dist/index.js'))) {
  console.error('There is no dist yet: run `npm run build` first.');
  process.exit(1);
}
try {
  checkFiles(install());
  checkModules();
  checkTypes();
  await checkScript();
  await checkLab();
} finally {
  rmSync(place, { recursive: true, force: true });
}
if (problems.length) console.error(`\n${problems.join('\n\n')}`);
process.exit(problems.length ? 1 : 0);
