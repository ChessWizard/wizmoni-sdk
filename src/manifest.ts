import type { Manifest } from './core/manifest';
import { MANIFEST_FORMAT } from './core/manifest';
import { VERSION } from './core/version';
import { botsProduct } from './features/bots/manifest';

/** Written into `dist/manifest.json`, so that a console can show, set up and try this version without knowing it. */
export const manifest = (version = VERSION): Manifest => ({
  format: MANIFEST_FORMAT,
  package: '@wizmoni/sdk',
  version,
  script: 'dist/cdn/chat.js',
  lab: 'dist/cdn/lab.js',
  client: { module: '@wizmoni/sdk', name: 'Wizmoni', env: { apiUrl: 'WIZMONI_API_URL', secretKey: 'WIZMONI_SECRET_KEY', publishableKey: 'WIZMONI_PUBLISHABLE_KEY' } },
  products: [botsProduct()],
});
