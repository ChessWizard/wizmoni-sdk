import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { transform } from 'esbuild';

/** Lets the code import a `.css` file as a minified text. The names get an ending, so that other CSS plugins leave them alone. */
export const cssText = {
  name: 'css-text',
  setup(build) {
    build.onResolve({ filter: /^\.{1,2}\/.*\.css$/ }, ({ path, resolveDir }) => ({ path: `${resolve(resolveDir, path)}?text`, namespace: 'css-text', watchFiles: [resolve(resolveDir, path)] }));
    build.onLoad({ filter: /\?text$/, namespace: 'css-text' }, async ({ path }) => {
      const file = path.slice(0, -'?text'.length);
      const { code } = await transform(await readFile(file, 'utf8'), { loader: 'css', minify: true, target: ['chrome111', 'safari16.4', 'firefox121'] });
      return { contents: code.trim(), loader: 'text', watchFiles: [file] };
    });
  },
};

/** Lets the code import any file as it is written: `import code from './chat.js?raw'`. */
export const rawText = {
  name: 'raw-text',
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, ({ path, resolveDir }) => ({ path: resolve(resolveDir, path), namespace: 'raw-text' }));
    build.onLoad({ filter: /\?raw$/, namespace: 'raw-text' }, async ({ path }) => {
      const file = path.slice(0, -'?raw'.length);
      return { contents: await readFile(file, 'utf8'), loader: 'text', watchFiles: [file] };
    });
  },
};
