import { readFile } from 'node:fs/promises';
import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeStream } from 'node:stream/web';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { DemoAnswer } from '@wizmoni/sdk/demo';
import { DemoServer } from '@wizmoni/sdk/demo';
import type { ChatAppearance } from '@wizmoni/sdk';
import { Wizmoni, isApiError, isWizmoniError } from '@wizmoni/sdk';
import type en from './words/en.json';

type Words = typeof en;
type Handler = (request: Request, url: URL) => Response | Promise<Response>;

const HERE = fileURLToPath(new URL('.', import.meta.url));
const TYPES: Record<string, string> = { '.css': 'text/css; charset=utf-8', '.gif': 'image/gif', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const USER = { id: 'u_1042', name: 'Wizard', email: 'wizard@example.com' };
const SIGNED_IN = 'acme_user=wizard';
const LOOK = JSON.parse(await readFile(join(HERE, 'look.json'), 'utf8')) as Partial<ChatAppearance>;

/** The back office asks nobody to sign in, so the shop answers on this computer only, and never to a form of another site. */
const isWelcome = ({ method, headers }: Request, { hostname }: URL) => ['localhost', '127.0.0.1'].includes(hostname) && (method === 'GET' || headers.get('sec-fetch-site') !== 'cross-site');

/** Your wizmoni when the environment names one. Otherwise one that lives in this program, with answers from the words of the shop. */
function connect(env: NodeJS.ProcessEnv, { bot, language }: Words) {
  const { WIZMONI_API_URL: apiUrl, WIZMONI_SECRET_KEY: secretKey, WIZMONI_PUBLISHABLE_KEY: publishableKey, WIZMONI_BOT: id } = env;
  if (apiUrl && secretKey && publishableKey && id) return { wizmoni: new Wizmoni({ apiUrl, secretKey, publishableKey }), id, publishableKey, apiUrl, demo: null };
  const answers = bot.answers.map(({ when, ...reply }) => [new RegExp(when, 'i'), reply] as const);
  const answer: DemoAnswer = ({ text }) => answers.find(([when]) => when.test(text) || when.test(text.toLocaleLowerCase(language)))?.[1] ?? bot.otherwise;
  const demo = new DemoServer({
    id: 'acme',
    name: 'Lumi',
    language,
    greeting: bot.greeting,
    starters: bot.starters,
    answer,
    person: { name: 'Mina', text: bot.person },
    appearance: { ...LOOK, avatarUrl: '/lumi.gif', teaser: bot.teaser },
  });
  return { wizmoni: new Wizmoni(demo.server), id: 'acme', publishableKey: demo.server.publishableKey, apiUrl: '', demo };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const goTo = (address: string, cookie: string) => new Response(null, { status: 303, headers: { location: address, 'set-cookie': `${cookie}; Path=/; HttpOnly; SameSite=Lax` } });
const isSignedIn = (request: Request) => (request.headers.get('cookie') ?? '').split('; ').includes(SIGNED_IN);
const streamed = (parts: AsyncIterable<string>, type: string) => new Response((Readable.toWeb(Readable.from(parts)) as unknown as ReadableStream<string>).pipeThrough(new TextEncoderStream()), { headers: { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' } });

const escaped = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
const valueAt = (values: unknown, path: string) => path.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown> | undefined)?.[name], values);

/** The shop as one function from a request to its answer. */
export function shop({ env = {}, words }: { env?: NodeJS.ProcessEnv; words: Words }): (request: Request) => Promise<Response> {
  const { wizmoni, id, publishableKey, apiUrl, demo } = connect(env, words);
  const bot = wizmoni.bot(id);
  const { office } = words;

  const page = (name: string): Handler => async (request, url) => {
    const values = { ...words, user: isSignedIn(request) ? USER.name : '', chat: { apiUrl: apiUrl || url.origin, bot: id, publishableKey }, json: JSON.stringify(office) };
    const html = await readFile(join(HERE, 'site', `${name}.html`), 'utf8');
    return new Response(html.replace(/\{\{([\w.]+)\}\}/g, (_, path: string) => escaped(String(valueAt(values, path)))), { headers: { 'content-type': 'text/html; charset=utf-8' } });
  };

  const actions: Record<string, (input: { id: string; text: string }) => Promise<unknown>> = {
    take: ({ id }) => bot.conversations.handOver(id),
    back: ({ id }) => bot.conversations.reopen(id),
    reply: ({ id, text }) => bot.conversations.reply(id, { text, author: 'Mina' }),
    whatsapp: async () => {
      const [customer] = await bot.conversations.list({ channel: 'whatsapp' }).all(1);
      if (!customer) return json({ message: office.noWhatsapp }, 409);
      const { conversationId } = await bot.whatsapp.send(customer.contact.id, { type: 'buttons', text: office.onItsWay, buttons: [{ id: 'yes', label: office.yes }, { id: 'later', label: office.later }] });
      if (demo) setTimeout(() => demo.desk.personWrites(conversationId, office.yes), 2_500);
    },
    slack: async () => {
      const notice = await bot.slack.notify({ title: office.order, text: office.packed, tone: 'info', fields: [{ label: office.customer, value: USER.name }, { label: office.items, value: words.lamps[0]?.name ?? '' }] });
      await bot.slack.update(notice.id, { title: office.order, text: office.gone, tone: 'success' });
      return notice;
    },
    ticket: async () => {
      const ticket = await bot.tickets.create({ title: office.broken, body: office.brokenText, priority: 'high', requester: USER });
      if (demo) setTimeout(() => demo.desk.teamMoves(ticket.id, 'in_progress'), 2_500);
      return ticket;
    },
  };

  async function* events(signal: AbortSignal) {
    yield ': open\n\n';
    for await (const event of wizmoni.events.stream({ bot: id, signal })) yield `data: ${JSON.stringify(event)}\n\n`;
  }

  const routes: Record<string, Handler> = {
    'GET /': page('shop'),
    'GET /help': page('help'),
    'GET /office': page('office'),
    'GET /chat.js': async () => new Response(await readFile(createRequire(import.meta.url).resolve('@wizmoni/sdk/cdn/chat.js'), 'utf8'), { headers: { 'content-type': 'text/javascript; charset=utf-8' } }),
    'POST /sign-in': () => goTo('/', SIGNED_IN),
    'POST /sign-out': async () => {
      await bot.sessions.revokeUser(USER.id);
      return goTo('/', 'acme_user=; Max-Age=0');
    },
    'POST /api/wizmoni-session': bot.sessions.handler((request) => (isSignedIn(request) ? { user: USER, attributes: { order: 1042 } } : null)),
    'GET /office/conversations': async () => json(await bot.conversations.list().all(20)),
    'GET /office/messages': async (_, url) => json(await bot.conversations.messages(url.searchParams.get('id') ?? '').all(100)),
    'GET /office/events': (request) => streamed(events(request.signal), 'text/event-stream'),
    'POST /office/ask': async (request) => streamed(bot.stream(await request.text(), { signal: request.signal }).text(), 'text/plain'),
    'POST /office/do': async (request) => {
      const { what, ...input } = (await request.json()) as { what: string; id: string; text: string };
      const done = await actions[what]?.(input);
      return done instanceof Response ? done : json({ ok: true });
    },
  };

  return async (request) => {
    const url = new URL(request.url);
    if (!isWelcome(request, url)) return new Response('Only on this computer', { status: 403 });
    try {
      if (demo && url.pathname.startsWith('/v1/')) {
        const isForm = request.headers.get('content-type')?.startsWith('multipart/');
        const body = !request.body ? undefined : isForm ? await request.formData() : await request.text();
        return await demo.fetch(request.url, { method: request.method, headers: request.headers, body, signal: request.signal });
      }
      const route = routes[`${request.method} ${url.pathname}`];
      if (route) return await route(request, url);
      const type = TYPES[extname(url.pathname)];
      const file = type && /^\/[\w-]+\.\w+$/.test(url.pathname) && (await readFile(join(HERE, 'site', url.pathname)).catch(() => null));
      return file ? new Response(new Uint8Array(file), { headers: { 'content-type': type } }) : new Response('Not found', { status: 404 });
    } catch (error) {
      if (!isWizmoniError(error)) throw error;
      return json({ message: isApiError(error, 'channel_not_ready') ? office.notReady : error.message }, 502);
    }
  };
}

/** Lets a function from `Request` to `Response` answer for a server of Node.js. */
export function listener(answer: (request: Request) => Promise<Response>): RequestListener {
  const reply = async (incoming: IncomingMessage, outgoing: ServerResponse, signal: AbortSignal) => {
    const { method = 'GET', headers, url = '/' } = incoming;
    const body = method === 'GET' || method === 'HEAD' ? {} : { body: Readable.toWeb(incoming) as unknown as BodyInit, duplex: 'half' };
    const answered = await answer(new Request(new URL(url, `http://${headers.host}`), { method, headers: headers as Record<string, string>, signal, ...body }));
    outgoing.writeHead(answered.status, Object.fromEntries(answered.headers));
    if (answered.body) await pipeline(Readable.fromWeb(answered.body as NodeStream), outgoing);
    else outgoing.end();
  };
  return (incoming, outgoing) => {
    const left = new AbortController();
    outgoing.on('close', () => left.abort());
    reply(incoming, outgoing, left.signal).catch((error: unknown) => {
      if (left.signal.aborted) return;
      console.error(error);
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end();
    });
  };
}

export const wordsIn = async (language: string) => JSON.parse(await readFile(join(HERE, 'words', `${language === 'tr' ? 'tr' : 'en'}.json`), 'utf8')) as Words;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { env } = process;
  const port = Number(env.PORT || 4330);
  createServer(listener(shop({ env, words: await wordsIn(process.argv[2] ?? 'en') }))).listen(port, '127.0.0.1', () =>
    console.log(`Acme is open on http://localhost:${port}, its back office on http://localhost:${port}/office.\n${env.WIZMONI_API_URL ? `Lumi answers from ${env.WIZMONI_API_URL}.` : 'Lumi answers by itself. To use a bot of your own, fill in examples/acme/.env.'}`),
  );
}
