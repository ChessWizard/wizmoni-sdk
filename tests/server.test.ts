import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Answer, BotEvent, Conversation, ExportedConversation } from '../src/index';
import { Wizmoni, isApiError } from '../src/index';
import { events, fakeApi, json, problem } from './helpers/fake-api';

const API = 'https://wizmoni.example.com';
const SECRET = 'wzsk_test_0123456789abcdef';
const answer = (text: string): Answer => ({ text, handedOff: false, handoffReason: null, sources: [], usage: { model: 'm', inputTokens: 1, outputTokens: 1, milliseconds: 5 } });

function client(api: ReturnType<typeof fakeApi>, more: Partial<ConstructorParameters<typeof Wizmoni>[0]> = {}) {
  return new Wizmoni({ apiUrl: API, secretKey: SECRET, fetch: api.fetch, ...more });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setTimerTickMode('nextTimerAsync');
  return () => vi.useRealTimers();
});

describe('the client for a server', () => {
  it('takes its settings from the environment', async () => {
    vi.stubEnv('WIZMONI_API_URL', API);
    vi.stubEnv('WIZMONI_SECRET_KEY', SECRET);
    const api = fakeApi(() => json({ items: [{ id: 'b1' }] }));
    expect(await new Wizmoni({ fetch: api.fetch }).bots.list()).toEqual([{ id: 'b1' }]);
    expect(api.seen[0]).toMatchObject({ path: '/v1/bots', headers: { authorization: `Bearer ${SECRET}` } });
    expect(api.seen[0]?.headers['user-agent']).toMatch(/^wizmoni-sdk-js\//);
  });

  it('says what is missing at the first call, so that a build can load your code without it', async () => {
    vi.stubEnv('WIZMONI_API_URL', '');
    vi.stubEnv('WIZMONI_SECRET_KEY', '');
    await expect(new Wizmoni().key()).rejects.toThrow(/apiUrl is missing/);
    await expect(new Wizmoni({ apiUrl: API }).bot('b1').ask('Hi')).rejects.toThrow(/secretKey is missing/);
    await expect(new Wizmoni({ apiUrl: API }).bot('b1').stream('Hi').answer()).rejects.toThrow(/secretKey is missing/);
    await expect(new Wizmoni({ apiUrl: API }).events.subscribe({ on: {} }).done).rejects.toThrow(/secretKey is missing/);
  });

  it('refuses a key that belongs in the page', () => {
    expect(() => new Wizmoni({ apiUrl: API, secretKey: 'wzpk_test_1' })).toThrow(/not a secret key/);
  });

  it('refuses to work in a page', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {});
    expect(() => new Wizmoni({ apiUrl: API, secretKey: SECRET })).toThrow(/belongs on a server/);
  });
});

describe('asking', () => {
  it('sends the question with its details', async () => {
    const api = fakeApi(() => json(answer('Two days.')));
    const reply = await client(api).bot('b1').ask('How long?', { user: { id: 'u1' }, attributes: { plan: 'team' }, idempotencyKey: 'order-1' });
    expect(reply.text).toBe('Two days.');
    expect(api.seen[0]).toMatchObject({ path: '/v1/bots/b1/ask', body: { question: 'How long?', user: { id: 'u1' }, attributes: { plan: 'team' } } });
    expect(api.seen[0]?.headers['idempotency-key']).toBe('order-1');
    expect(api.seen[0]?.body).not.toHaveProperty('idempotencyKey');
  });

  it('gives the answer while it is written', async () => {
    const script = [{ data: { type: 'activity', activity: 'thinking' } }, { data: { type: 'delta', text: 'Two ' } }, { data: { type: 'delta', text: 'days.' } }, { data: { type: 'answer', answer: answer('Two days.') } }];
    const bot = client(fakeApi(() => events(script))).bot('b1');
    const stream = bot.stream('How long?');
    const words: string[] = [];
    for await (const text of stream.text()) words.push(text);
    expect(words).toEqual(['Two ', 'days.']);
    expect((await stream.answer()).text).toBe('Two days.');
    expect((await bot.stream('How long?').answer()).text).toBe('Two days.');
    expect(await new Response(bot.stream('How long?').toReadableStream()).text()).toBe('Two days.');
    await expect((async () => { for await (const event of stream) expect(event).toBeNull(); })()).rejects.toThrow(/already being read/);
  });

  it('turns a failure in the middle into an error', async () => {
    const failed = client(fakeApi(() => events([{ data: { type: 'delta', text: 'Tw' } }, { data: { type: 'error', error: { type: 'server', code: 'answer_failed', message: 'no' } } }]))).bot('b1');
    await expect(failed.stream('x').answer()).rejects.toSatisfy((error: unknown) => isApiError(error, 'answer_failed'));
    const cut = client(fakeApi(() => events([{ data: { type: 'delta', text: 'Tw' } }]))).bot('b1');
    await expect(cut.stream('x').answer()).rejects.toThrow(/before the answer was finished/);
  });

  it('remembers what was said in a talk', async () => {
    const api = fakeApi(
      () => json(answer('Two days.')),
      () => events([{ data: { type: 'answer', answer: answer('Yes.') } }]),
      () => json(answer('Bye.')),
    );
    const talk = client(api).bot('b1').talk({ user: { id: 'u1' } });
    await talk.ask('How long?');
    await talk.stream('Also abroad?').answer();
    await talk.ask('Thanks');
    expect(api.seen[2]?.body).toMatchObject({
      user: { id: 'u1' },
      history: [
        { role: 'user', content: 'How long?' },
        { role: 'assistant', content: 'Two days.' },
        { role: 'user', content: 'Also abroad?' },
        { role: 'assistant', content: 'Yes.' },
      ],
    });
  });

  it('sends as much of a long talk as wizmoni takes, the latest first', async () => {
    const long = 'x'.repeat(1_000_000);
    const api = fakeApi(() => json(answer('')), () => json(answer('Fine.')));
    const talk = client(api).bot('b1').talk({ history: [{ role: 'user', content: long }, { role: 'assistant', content: long }, { role: 'user', content: long }, { role: 'assistant', content: 'Last.' }] });
    await talk.ask('One');
    await talk.ask('Two');
    const sent = api.seen.map((seen) => (seen.body as { history: { content: string }[] }).history.map((turn) => turn.content.length));
    expect(sent).toEqual([[1_000_000, 1_000_000, 5], [1_000_000, 1_000_000, 5, 3]]);
    expect(talk.history).toHaveLength(7);
  });
});

describe('chat sessions', () => {
  it('use the publishable key of the client unless another is given', async () => {
    const api = fakeApi(() => json({ id: 's1', token: 'wzcs_1' }));
    const wizmoni = client(api, { publishableKey: 'wzpk_live_1' });
    await wizmoni.bot('b1').sessions.create({ user: { id: 'u1', name: 'Wizard' } });
    await wizmoni.bot('b1').sessions.create({ user: { id: 'u1' }, publishableKey: 'wzpk_live_2' });
    expect(api.seen.map((seen) => (seen.body as { publishableKey: string }).publishableKey)).toEqual(['wzpk_live_1', 'wzpk_live_2']);
    await expect(client(api).bot('b1').sessions.create({ user: { id: 'u1' } })).rejects.toThrow(/publishableKey is missing/);
  });

  it('answer the page through one function', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const api = fakeApi(() => json({ id: 's1', token: 'wzcs_1' }), () => problem(403, 'permission', 'scope_missing'));
    const post = client(api, { publishableKey: 'wzpk_live_1' })
      .bot('b1')
      .sessions.handler((request) => (request.headers.get('cookie') ? { user: { id: 'u1' } } : null));
    const signedOut = await post(new Request('https://shop.example.com/api/wizmoni-session', { method: 'POST' }));
    expect(signedOut.status).toBe(401);
    const page = new Request('https://shop.example.com/api/wizmoni-session', { method: 'POST', headers: { cookie: 'sid=1' } });
    const opened = await post(page);
    expect(opened.status).toBe(200);
    expect(opened.headers.get('cache-control')).toBe('no-store');
    expect(await opened.json()).toEqual({ id: 's1', token: 'wzcs_1' });
    const refused = await post(page);
    expect(refused.status).toBe(502);
    expect(await refused.json()).toEqual({ error: { code: 'scope_missing', message: 'The chat could not be opened.' } });
    const elsewhere = await post(new Request(page.url, { method: 'POST', headers: { cookie: 'sid=1', 'sec-fetch-site': 'cross-site' } }));
    expect(elsewhere.status).toBe(403);
    expect(api.seen).toHaveLength(2);
  });
});

describe('the channels', () => {
  it('send WhatsApp messages of every kind', async () => {
    const api = fakeApi(() => json({ conversationId: 'c1' }));
    const { whatsapp } = client(api).bot('b1');
    await whatsapp.send('+90 555 000 11 22', 'On its way');
    await whatsapp.send('905550001122', { type: 'template', name: 'order_sent', language: 'en', values: ['1042'] }, { name: 'Wizard' });
    expect(api.seen[0]?.body).toEqual({ to: '+90 555 000 11 22', message: { type: 'text', text: 'On its way' } });
    expect(api.seen[1]?.body).toEqual({ to: '905550001122', name: 'Wizard', message: { type: 'template', name: 'order_sent', language: 'en', values: ['1042'] } });
    api.next(() => json({ items: [{ id: 'c1' }], next: null }));
    expect(await whatsapp.conversationWith('+90 555 000 11 22')).toEqual({ id: 'c1' });
    expect(api.seen[2]?.query).toEqual({ contact: '905550001122', limit: '1', channel: 'whatsapp' });
  });

  it('post notices and tickets in Slack', async () => {
    const api = fakeApi(() => json({ id: 'x' }));
    const { slack, tickets } = client(api).bot('b1');
    await slack.notify('Deploy started');
    await slack.update('x', { title: 'Deploy finished', tone: 'success' });
    await tickets.create({ title: 'Broken parcel', priority: 'high', reference: 'order-7' });
    await tickets.resolve('t1');
    await tickets.comment('t1', 'Sent a new one');
    expect(api.seen.map((seen) => [seen.method, seen.path, seen.body])).toEqual([
      ['POST', '/v1/bots/b1/slack/messages', { text: 'Deploy started' }],
      ['PATCH', '/v1/bots/b1/slack/messages/x', { title: 'Deploy finished', tone: 'success' }],
      ['POST', '/v1/bots/b1/tickets', { title: 'Broken parcel', priority: 'high', reference: 'order-7' }],
      ['PATCH', '/v1/bots/b1/tickets/t1', { status: 'resolved' }],
      ['POST', '/v1/bots/b1/tickets/t1/entries', { text: 'Sent a new one' }],
    ]);
    api.next(() => json({ items: [], next: null }));
    expect(await tickets.find('order-8')).toBeNull();
  });

  it('join meetings at a time and wait for the notes', async () => {
    const meeting = (report: string) => json({ meeting: { id: 'm1', report }, transcript: [], report: null, items: [] });
    const api = fakeApi(() => json({ id: 'm1' }));
    const { meet } = client(api).bot('b1');
    await meet.join('https://meet.google.com/abc-defg-hij', { joinAt: new Date('2027-01-04T09:00:00Z'), mode: 'notes' });
    expect(api.seen[0]?.body).toEqual({ url: 'https://meet.google.com/abc-defg-hij', mode: 'notes', joinAt: '2027-01-04T09:00:00.000Z' });
    api.seen.length = 0;
    api.next(() => meeting('none'), () => meeting('pending'), () => meeting('pending'), () => meeting('ready'));
    expect((await meet.report('m1')).meeting.report).toBe('ready');
    expect(api.seen.map((seen) => seen.method)).toEqual(['GET', 'POST', 'GET', 'GET']);
    api.seen.length = 0;
    await meet.report('m1');
    expect(api.seen.map((seen) => seen.method)).toEqual(['GET']);
  });

  it('tell what a bot can do where', async () => {
    const api = fakeApi(() => json({ id: 'b1', enabled: true, channels: [{ type: 'whatsapp', enabled: true, can: ['text', 'template'] }, { type: 'slack', enabled: false, can: ['notice'] }] }));
    const bot = client(api).bot('b1');
    expect(await bot.can('whatsapp', 'template')).toBe(true);
    expect(await bot.can('whatsapp', 'location')).toBe(false);
    expect(await bot.can('slack')).toBe(false);
    expect(await bot.can('meet')).toBe(false);
  });
});

describe('what happens', () => {
  const event = (id: string, type: BotEvent['type'] = 'message.created') => ({ id, data: { id, botId: 'b1', createdAt: '', type, conversation: { id: 'c1' } as Conversation, message: { id: `m${id}` } } as unknown as BotEvent });

  it('is followed from now on, across a broken line', async () => {
    let left = false;
    const api = fakeApi(
      () => json({ items: [], cursor: '40', more: false }),
      () => events([event('41')], 'cut'),
      () => events([event('42')], 'open', () => (left = true)),
    );
    const seen: string[] = [];
    for await (const item of client(api).events.stream({ bot: 'b1', types: ['message.created', 'ticket.updated'] })) {
      seen.push(item.id);
      if (item.id === '42') break;
    }
    expect(seen).toEqual(['41', '42']);
    expect(api.seen.map((request) => request.query)).toEqual([
      { types: 'message.created,ticket.updated', bot: 'b1' },
      { types: 'message.created,ticket.updated', bot: 'b1', after: '40' },
      { types: 'message.created,ticket.updated', bot: 'b1', after: '41' },
    ]);
    await vi.waitFor(() => expect(left).toBe(true));
  });

  it('reaches your handlers one after another, and a failing one does not stop the rest', async () => {
    const api = fakeApi(() => events([event('1'), event('2', 'conversation.updated'), event('3')], 'open'));
    const seen: string[] = [];
    const cursors: string[] = [];
    const failures: unknown[] = [];
    const subscription = client(api).events.subscribe({
      after: '0',
      on: {
        'message.created': async ({ message }) => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          seen.push(message.id);
          if (message.id === 'm1') throw new Error('mine');
        },
        'conversation.updated': ({ conversation }) => void seen.push(conversation.id),
      },
      onCursor: (cursor) => {
        cursors.push(cursor);
        if (cursor === '3') subscription.close();
      },
      onError: (error) => void failures.push(error),
    });
    await subscription.done;
    expect(cursors).toEqual(['1', '2', '3']);
    expect(seen).toEqual(['m1', 'c1', 'm3']);
    expect(failures).toHaveLength(1);
    expect(api.seen[0]?.query).toEqual({ after: '0', types: 'message.created,conversation.updated' });
  });

  it('follows one conversation without losing or repeating a message', async () => {
    const message = (id: string) => ({ data: { type: 'message', message: { id } } });
    const state = { data: { type: 'conversation', conversation: { id: 'c1' } } };
    const api = fakeApi(() => events([state, message('m1')], 'cut'), () => events([state, message('m2')], 'open'));
    const seen: string[] = [];
    for await (const item of client(api).bot('b1').conversations.follow('c1')) {
      if (item.type === 'message') seen.push(item.message.id);
      if (seen.length === 2) break;
    }
    expect(seen).toEqual(['m1', 'm2']);
    expect(api.seen.map((request) => request.query)).toEqual([{}, { after: 'm1' }]);
  });
});

describe('kept conversations', () => {
  const talk = (id: string) => ({ data: { type: 'conversation', conversation: { id } } });
  const messages = (...ids: string[]) => ({ data: { type: 'messages', messages: ids.map((id) => ({ id })) } });
  const shapeOf = (items: ExportedConversation[]) => items.map((item) => [item.conversation.id, item.messages.map((message) => message.id)]);

  it('come whole, one after the other', async () => {
    const api = fakeApi(() => events([talk('c1'), messages('m1', 'm2'), ': ping\n\n', messages('m3'), talk('c2'), talk('c3'), messages('m4'), { data: { type: 'done', conversations: 3, messages: 4 } }], 'open'));
    const seen: ExportedConversation[] = [];
    for await (const item of client(api).bot('b1').conversations.export({ from: new Date('2026-01-01T00:00:00Z'), to: '2026-02-01T00:00:00Z', channel: 'web' })) seen.push(item);
    expect(shapeOf(seen)).toEqual([['c1', ['m1', 'm2', 'm3']], ['c2', []], ['c3', ['m4']]]);
    expect(api.seen[0]).toMatchObject({ method: 'GET', path: '/v1/bots/b1/conversations/export', query: { from: '2026-01-01T00:00:00.000Z', to: '2026-02-01T00:00:00Z', channel: 'web' } });
  });

  it('are never handed over in part', async () => {
    const taken: ExportedConversation[] = [];
    const take = async (api: ReturnType<typeof fakeApi>) => {
      taken.length = 0;
      for await (const item of client(api).bot('b1').conversations.export()) taken.push(item);
    };
    const failure = { data: { type: 'error', error: { type: 'server', code: 'unavailable', message: 'The database does not answer.' } } };
    await expect(take(fakeApi(() => events([talk('c1'), messages('m1'), talk('c2'), failure])))).rejects.toMatchObject({ code: 'unavailable' });
    expect(shapeOf(taken)).toEqual([['c1', ['m1']]]);
    await expect(take(fakeApi(() => events([talk('c1'), messages('m1')])))).rejects.toThrow('broke off');
    expect(taken).toEqual([]);
    await expect(take(fakeApi(() => events([talk('c1')], 'cut')))).rejects.toMatchObject({ name: 'WizmoniConnectionError' });
  });

  it('stop when you stop', async () => {
    let left = false;
    const api = fakeApi(() => events([talk('c1'), messages('m1'), talk('c2')], 'open', () => (left = true)));
    for await (const item of client(api).bot('b1').conversations.export()) {
      expect(item.conversation.id).toBe('c1');
      break;
    }
    await vi.waitFor(() => expect(left).toBe(true));
  });

  it('are listed for a time, and deleted with everything about a person', async () => {
    const api = fakeApi(() => json({ items: [], next: null }), () => json({ ok: true, conversations: 2, tickets: 1 }), () => json({ ok: true, conversations: 0, tickets: 0 }));
    const bot = client(api).bot('b1');
    await bot.conversations.list({ from: new Date('2026-01-01T00:00:00Z'), limit: 10 });
    expect(await bot.contacts.delete('+90 532 000 00 01', { tickets: true })).toEqual({ ok: true, conversations: 2, tickets: 1 });
    await bot.contacts.delete('u_1042');
    expect(api.seen.map(({ method, path, query }) => [method, path, query])).toEqual([
      ['GET', '/v1/bots/b1/conversations', { from: '2026-01-01T00:00:00.000Z', limit: '10' }],
      ['DELETE', '/v1/bots/b1/contacts/%2B90%20532%20000%2000%2001', { tickets: 'true' }],
      ['DELETE', '/v1/bots/b1/contacts/u_1042', {}],
    ]);
  });

  it('stay as long as you say', async () => {
    const kept = { keep: 'all', days: 365, quietHours: 24, localDays: 30, mask: true, database: null, databases: [], held: { conversations: 1, messages: 2, oldestAt: null }, waiting: 0 };
    const api = fakeApi(() => json(kept));
    const bot = client(api).bot('b1');
    expect((await bot.storage.get()).days).toBe(365);
    expect((await bot.storage.update({ days: 365, mask: true, databaseId: null })).mask).toBe(true);
    expect(api.seen.map(({ method, path, body }) => [method, path, body])).toEqual([['GET', '/v1/bots/b1/storage', undefined], ['PATCH', '/v1/bots/b1/storage', { days: 365, mask: true, databaseId: null }]]);
  });
});
