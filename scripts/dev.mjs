#!/usr/bin/env node
/** Serves the gallery from the sources while you work on them: `npm run dev`, on http://127.0.0.1:4321 or the port in PORT. */
import { readFile } from 'node:fs/promises';
import { createServer, request as ask } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { context } from 'esbuild';
import { gallery } from './site.mjs';

const ICON = join(fileURLToPath(new URL('..', import.meta.url)), 'docs/assets/icon.svg');
const HOST = '127.0.0.1';

const pages = await context({ ...gallery({ isDev: true }), write: false });
const inner = await pages.serve({ host: HOST, port: 0, servedir: 'examples/gallery' });

const server = createServer(async (request, response) => {
  if (request.url === '/icon.svg') return response.writeHead(200, { 'content-type': 'image/svg+xml' }).end(await readFile(ICON));
  const passed = ask({ hostname: HOST, port: inner.port, path: request.url, method: request.method, headers: request.headers }, (answer) => {
    response.writeHead(answer.statusCode, answer.headers);
    answer.pipe(response);
  });
  passed.on('error', () => response.destroy());
  return request.pipe(passed);
});

server.listen(Number(process.env.PORT || 4321), HOST, () => console.log(`The gallery is on http://${HOST}:${server.address().port}. Reload the page to see a change.`));
