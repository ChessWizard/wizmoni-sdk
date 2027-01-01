import { readFileSync } from 'node:fs';
import { readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import type { Options } from 'tsup';
import { defineConfig } from 'tsup';
import { cssText } from './scripts/css-text.mjs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const banner = `/*! @wizmoni/sdk ${version} | Apache-2.0 | https://github.com/ChessWizard/wizmoni-sdk */`;

const shared: Options = {
  target: 'es2022',
  sourcemap: true,
  treeshake: true,
  define: { __SDK_VERSION__: JSON.stringify(version) },
  esbuildPlugins: [cssText],
};

const core = { index: 'src/index.ts', chat: 'src/chat.ts', demo: 'src/demo.ts' };
const element = { element: 'src/element.ts' };
const react = { react: 'src/react.ts' };
const itself = ['@wizmoni/sdk/chat'];
const asReact: Options = { ...shared, treeshake: false, external: [...itself, 'react', 'react-dom'] };

/** Entries of their own only move this code into files of its own, so that a bundler can leave out what a page does not use. */
const apart = {
  core: { 'parts/client': 'src/features/bots/chat/client.ts', 'parts/markdown': 'src/features/bots/widget/view/markdown.ts', 'parts/widget': 'src/features/bots/widget/create.ts' },
  react: { 'parts/message-text': 'src/features/bots/react/message-text.ts', 'parts/use-chat': 'src/features/bots/react/use-chat.ts', 'parts/wizmoni-chat': 'src/features/bots/react/wizmoni-chat.ts' },
};

/** Names carry a hash of the content, so what an older build wrote would stay beside the new files and travel with the package. */
async function forgetOlderBuild(): Promise<void> {
  const entries = await readdir('dist', { recursive: true, withFileTypes: true }).catch(() => []);
  await Promise.all(entries.filter((entry) => entry.isFile()).map((entry) => unlink(join(entry.parentPath, entry.name))));
}

/** Files for a page without a bundler, each one with a name of its own on `window`. */
const script = (name: string, entry: string, globalName: string): Options => ({ ...shared, name, entry: { [`cdn/${name}`]: entry }, format: 'iife', globalName, target: 'es2020', minify: true, sourcemap: false, treeshake: false, outExtension: () => ({ js: '.js' }), banner: { js: banner } });

const builds: Options[] = [
  { ...shared, name: 'core', entry: { ...core, ...apart.core }, format: 'esm', dts: { entry: core } },
  { ...shared, name: 'core', entry: core, format: 'cjs', dts: true, sourcemap: false },
  { ...shared, name: 'element', entry: element, format: ['esm', 'cjs'], dts: true, sourcemap: false, external: itself },
  { ...asReact, name: 'react', entry: { ...react, ...apart.react }, format: 'esm', dts: { entry: react } },
  { ...asReact, name: 'react', entry: react, format: 'cjs', dts: true, sourcemap: false },
  script('chat', 'src/cdn.ts', 'Wizmoni'),
  script('lab', 'src/lab.ts', 'WizmoniLab'),
];

export default defineConfig(async () => {
  await forgetOlderBuild();
  return builds;
});
