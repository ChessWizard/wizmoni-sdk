import type { Server } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeStream } from 'node:stream/web';
import { afterEach, describe, expect, it } from 'vitest';
import { listener, shop, wordsIn } from '../examples/acme/server';
import type { BotEvent, ChatEvent, Conversation, Message } from '../src/core/api/types';

const running: Server[] = [];
afterEach(() => running.splice(0).forEach((server) => (server.closeAllConnections(), server.close())));

async function open(language = 'en') {
  const words = await wordsIn(language);
  const server = createServer(listener(shop({ words })));
  running.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const post = (path: string, body?: unknown, headers: Record<string, string> = {}) => fetch(`${base}${path}`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { base, words, post, act: (what: string, more: object = {}) => post('/office/do', { what, ...more }) };
}

async function* told<T>(response: Response): AsyncGenerator<T> {
  let rest = '';
  for await (const part of Readable.fromWeb(response.body as NodeStream).setEncoding('utf8') as AsyncIterable<string>) {
    const lines = `${rest}${part}`.split('\n\n');
    rest = lines.pop() ?? '';
    for (const line of lines) if (line.startsWith('data: ')) yield JSON.parse(line.slice(6)) as T;
  }
}

describe('the shop of Acme', () => {
  it.each(['en', 'tr'])('fills every page with the words of its language (%s)', async (language) => {
    const { base, words } = await open(language);
    for (const [path, text] of [['/', words.shop.title], ['/help', words.help.title], ['/office', words.office.title]] as const) {
      const html = await (await fetch(`${base}${path}`)).text();
      expect(html, path).toContain(`<html lang="${language}">`);
      expect(html, path).toContain(text);
      expect(html, path).not.toMatch(/\{\{|undefined|\[object/);
      for (const [, file] of html.matchAll(/(?:src|href)="(\/[\w-]+\.\w+)"/g)) if (file !== '/chat.js') expect((await fetch(`${base}${file}`)).status, file).toBe(200);
    }
  });

  it('says the same in both languages', async () => {
    const keys = (value: unknown, path = ''): string[] => (value && typeof value === 'object' ? Object.entries(value).flatMap(([name, inner]) => keys(inner, `${path}.${name}`)) : [path]);
    const [en, tr] = await Promise.all([wordsIn('en'), wordsIn('tr')]);
    const plain = (words: typeof en) => keys({ ...words, bot: { ...words.bot, answers: words.bot.answers.length } });
    expect(plain(tr)).toEqual(plain(en));
  });

  it('opens a chat for whoever is signed in, and closes it again', async () => {
    const { base, post } = await open();
    expect((await post('/api/wizmoni-session')).status).toBe(401);
    const entered = await post('/sign-in');
    expect(entered.status).toBe(303);
    const cookie = (entered.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    expect(await (await fetch(base, { headers: { cookie } })).text()).toContain('data-user="Wizard"');
    const { token } = (await (await post('/api/wizmoni-session', {}, { cookie })).json()) as { token: string };
    const session = () => fetch(`${base}/v1/chat/session`, { headers: { authorization: `Bearer ${token}` } });
    expect(await (await session()).json()).toMatchObject({ signedIn: true, name: 'Wizard' });
    await post('/sign-out', undefined, { cookie });
    expect((await session()).status).toBe(401);
  });

  it.each([['en', 'Is Dune bright enough for my desk?', '800 lumen'], ['tr', 'İade nasıl yapılır?', '3 gün']])('answers word by word, and lets the team go on (%s)', async (language, question, part) => {
    const { base, post, act } = await open(language);
    const { token } = (await (await post('/v1/chat/acme/sessions', {})).json()) as { token: string };
    const answered = await fetch(`${base}/v1/chat/messages`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'm-1', text: question, locale: language }) });
    const events: ChatEvent[] = [];
    for await (const event of told<ChatEvent>(answered)) events.push(event);
    expect(events.filter((event) => event.type === 'delta').length).toBeGreaterThan(10);
    expect(events.filter((event) => event.type === 'message').at(-1)?.message.text).toContain(part);
    const [talk] = (await (await fetch(`${base}/office/conversations`)).json()) as Conversation[];
    expect((await act('reply', { id: talk?.id, text: 'Hello' })).status).toBe(200);
    const messages = (await (await fetch(`${base}/office/messages?id=${talk?.id}`)).json()) as Message[];
    expect(messages.at(-1)).toMatchObject({ role: 'agent', author: 'Mina', text: 'Hello' });
  });

  it('writes to WhatsApp and Slack from its server, and hears what comes back', async () => {
    const { base, act, words } = await open();
    const heard: BotEvent[] = [];
    const line = await fetch(`${base}/office/events`);
    const listening = (async () => {
      for await (const event of told<BotEvent>(line)) {
        heard.push(event);
        if (['ticket.updated', 'message.created'].every((type) => heard.some((item) => item.type === type)) && heard.some((item) => 'message' in item && item.message.role === 'user')) return;
      }
    })();
    for (const what of ['whatsapp', 'slack', 'ticket']) expect((await act(what)).status, what).toBe(200);
    await listening;
    expect(heard.find((event) => event.type === 'ticket.created')).toMatchObject({ ticket: { title: words.office.broken, priority: 'high' } });
    expect(heard.find((event) => event.type === 'ticket.updated')).toMatchObject({ ticket: { status: 'in_progress', assignee: 'Mina' } });
    const note = await fetch(`${base}/office/ask`, { method: 'POST', body: words.office.askText });
    expect(await note.text()).toContain('Each one is turned by hand');
  }, 15_000);

  it('answers on this computer only, and to no form of another site', async () => {
    const { post } = await open();
    expect((await post('/office/do', { what: 'slack' }, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    const answer = shop({ words: await wordsIn('en') });
    expect((await answer(new Request('http://shop.example.com/office'))).status).toBe(403);
    expect((await answer(new Request('http://localhost/../server.ts'))).status).toBe(404);
    expect((await answer(new Request('http://localhost/words/en.json'))).status).toBe(404);
  });
});
