import type { ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import { Wizmoni } from '@wizmoni/sdk';

const { PORT = '3000', WIZMONI_API_URL = '', WIZMONI_PUBLISHABLE_KEY = '', WIZMONI_BOT = '' } = process.env;

const bot = new Wizmoni().bot(WIZMONI_BOT);

/** Stands in for your own sign-in: here everybody is Lee. */
const signedIn = () => ({ id: 'u_1042', name: 'Lee', email: 'lee@example.com', plan: 'team' });

const page = () => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Acme lamps</title>
  </head>
  <body>
    <h1>Hello ${signedIn().name}</h1>
    <p>The chat knows who you are, because this server told it.</p>
    <script async src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
      data-api-url="${WIZMONI_API_URL}" data-bot="${WIZMONI_BOT}" data-publishable-key="${WIZMONI_PUBLISHABLE_KEY}"
      data-session-url="/api/wizmoni-session"></script>
  </body>
</html>`;

const routes: Record<string, (url: URL, response: ServerResponse) => Promise<void>> = {
  'GET /': async (_url, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(page());
  },
  'POST /api/wizmoni-session': async (_url, response) => {
    const { id, name, email, plan } = signedIn();
    const session = await bot.sessions.create({ user: { id, name, email }, attributes: { plan } });
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(session));
  },
  'GET /ask': async (url, response) => {
    response.setHeader('content-type', 'text/plain; charset=utf-8');
    for await (const words of bot.stream(url.searchParams.get('q') || 'What can you help me with?').text()) response.write(words);
    response.end();
  },
};

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${PORT}`);
  const route = routes[`${request.method} ${url.pathname}`];
  if (!route) return void response.writeHead(404).end();
  route(url, response).catch((error: unknown) => {
    console.error(error);
    if (!response.headersSent) response.writeHead(502);
    response.end();
  });
});

server.listen(Number(PORT), () => console.log(`Open http://localhost:${PORT}, or http://localhost:${PORT}/ask?q=Hello`));
