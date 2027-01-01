import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const source = (file: string) => fileURLToPath(new URL(`./src/${file}`, import.meta.url));

/** Vitest empties whatever is named .css, so these get another name. */
const TEXT = '\0text:';

export default defineConfig({
  plugins: [
    {
      name: 'css-as-text',
      enforce: 'pre',
      async resolveId(source, importer) {
        if (!/\.css(?:\?raw)?$/.test(source)) return null;
        const found = await this.resolve(source.replace(/\?raw$/, ''), importer, { skipSelf: true });
        return found && `${TEXT}${found.id.slice(0, -'.css'.length)}`;
      },
      load: (id) => (id.startsWith(TEXT) ? `export default ${JSON.stringify(readFileSync(`${id.slice(TEXT.length)}.css`, 'utf8'))};` : null),
    },
  ],
  resolve: {
    alias: [
      { find: /^@wizmoni\/sdk\/(chat|element|react|demo)$/, replacement: source('$1.ts') },
      { find: /^@wizmoni\/sdk$/, replacement: source('index.ts') },
    ],
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
