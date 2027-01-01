import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatClient, ChatItem } from '../src/chat';
import { ChatClient as Client } from '../src/chat';
import { problem } from './helpers/fake-api';
import { cutAfter, isSend, memoryStorage, quickTimers, watchedDemo } from './helpers/demo';

let local: Storage;
let session: Storage;

beforeEach(() => {
  local = memoryStorage();
  session = memoryStorage();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', session);
  return quickTimers();
});

const said = (client: ChatClient) => client.getState().items.map((item) => `${item.role}: ${item.text || item.event}`);
const until = (client: ChatClient, done: () => boolean) =>
  new Promise<void>((resolve) => {
    if (done()) return resolve();
    const forget = client.subscribe(() => {
      if (!done()) return;
      forget();
      resolve();
    });
  });

describe('before the first message', () => {
  it('only the settings are asked for, and nothing is kept in the browser', async () => {
    const demo = watchedDemo({ greeting: 'Hello!' });
    const client = demo.client();
    expect(client.getState().phase).toBe('idle');
    await client.load();
    expect(client.getState()).toMatchObject({ phase: 'ready', signedIn: false, conversation: null });
    expect(said(client)).toEqual(['assistant: Hello!']);
    expect(demo.paths()).toEqual(['GET /demo/config']);
    expect(demo.asked[0]?.headers.get('x-wizmoni-key')).toBe('wzpk_demo');
    expect(local.length + session.length).toBe(0);
  });

  it('a secret key in a page is refused with a warning', () => {
    const { server } = watchedDemo();
    expect(() => new Client({ ...server.setup, publishableKey: 'wzsk_live_1' })).toThrow(/Never put it in a page/);
    expect(() => new Client({ ...server.setup, bot: '' })).toThrow('bot is missing');
  });

  it('a refusal is told, and loading again tries again', async () => {
    const demo = watchedDemo();
    demo.once(() => true, () => problem(403, 'permission', 'origin_not_allowed'));
    const client = demo.client();
    const problems: string[] = [];
    client.on('problem', ({ code }) => problems.push(code));
    await client.load();
    expect(client.getState()).toMatchObject({ phase: 'failed', problem: { code: 'origin_not_allowed' } });
    expect(problems).toEqual(['origin_not_allowed']);
    await client.load();
    expect(client.getState()).toMatchObject({ phase: 'ready', problem: null });
  });
});

describe('a message', () => {
  it('is on screen at once, and the answer grows until it is done', async () => {
    const demo = watchedDemo({ answer: () => 'Two or three days.' });
    const client = demo.client();
    await client.load();
    const states: string[] = [];
    const keys = new Set<string>();
    client.subscribe(() => {
      const last = client.getState().items.at(-1) as ChatItem;
      keys.add(last.key);
      const line = `${last.role} ${last.state} ${last.text}`;
      if (states.at(-1) !== line) states.push(line);
    });
    await client.send('  How long?  ');
    expect(states).toEqual(['user queued How long?', 'user sending How long?', 'user done How long?', 'assistant writing Two', 'assistant writing Two or', 'assistant writing Two or three', 'assistant writing Two or three days.', 'assistant done Two or three days.']);
    expect(keys.size).toBe(2);
    expect(client.getState()).toMatchObject({ activity: null, problem: null, conversation: { status: 'open', answering: false } });
    expect(JSON.parse(local.getItem('wizmoni:demo:visitor') as string)).toMatchObject({ token: expect.stringMatching(/^wzcs_/) as string });
  });

  it('waits for the answer to the one before it', async () => {
    const demo = watchedDemo({ answer: ({ text }) => `Re: ${text}`, greeting: '' });
    const client = demo.client();
    await Promise.all([client.send('one'), client.send('two'), client.send('three')]);
    expect(said(client)).toEqual(['user: one', 'assistant: Re: one', 'user: two', 'assistant: Re: two', 'user: three', 'assistant: Re: three']);
    expect(new Set(demo.asked.filter(isSend).map((asked) => (asked.body as { conversationId?: string }).conversationId)).size).toBe(2);
  });

  it('is nothing when there is nothing to send', async () => {
    const demo = watchedDemo();
    await demo.client().send('   ');
    expect(demo.asked).toHaveLength(0);
  });

  it('carries files, and shows them before they have arrived', async () => {
    const demo = watchedDemo({ answer: ({ files }) => `I see ${files.join(', ')}` });
    const client = demo.client();
    const photo = new File(['x'], 'crack.png', { type: 'image/png' });
    const sent = client.send('', { files: [photo] });
    expect(client.getState().items.at(-1)?.files).toEqual([{ id: null, name: 'crack.png', mediaType: 'image/png', size: 1, kind: 'image', source: photo }]);
    await sent;
    const own = client.getState().items.find((item) => item.role === 'user') as ChatItem;
    expect(own.files[0]).toMatchObject({ id: expect.stringMatching(/^f_/) as string, source: photo });
    expect(client.getState().items.at(-1)?.text).toBe('I see crack.png');
    expect(await (await client.file(own.files[0]?.id as string)).text()).toBe('x');
  });

  it('is answered once although the line breaks in the middle of the answer', async () => {
    const demo = watchedDemo({ answer: () => 'It takes two or three days.', wordMs: 400 });
    demo.once(isSend, (real) => cutAfter(real, 'two'));
    const client = demo.client();
    const activities = new Set<string | null>();
    client.subscribe(() => activities.add(client.getState().activity));
    await client.send('How long?');
    expect(said(client).slice(1)).toEqual(['user: How long?', 'assistant: It takes two or three days.']);
    const ids = demo.asked.filter(isSend).map((asked) => (asked.body as { id: string }).id);
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(1);
    expect(activities).toContain('waiting');
  });

  it('can be sent again after it failed, still as the same message', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.' });
    const client = demo.client();
    demo.once(isSend, () => problem(429, 'rate_limit', 'daily_limit', { 'retry-after': '40000' }));
    await client.send('Open today?');
    const failed = client.getState().items.at(-1) as ChatItem;
    expect(failed).toMatchObject({ state: 'failed', problem: { code: 'daily_limit', retryAfter: 40_000 } });
    expect(client.getState().activity).toBeNull();
    await client.retry(failed.key);
    expect(said(client).slice(1)).toEqual(['user: Open today?', 'assistant: Yes.']);
    await client.retry(failed.key);
    expect(demo.asked.filter(isSend)).toHaveLength(2);
  });

  it('starts a new conversation when the old one is gone', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', greeting: '' });
    const client = demo.client();
    await client.send('one');
    const first = client.getState().conversation?.id;
    demo.once(isSend, () => problem(404, 'not_found', 'conversation_not_found'));
    await client.send('two');
    expect(client.getState().conversation?.id).not.toBe(first);
    expect(client.getState().items.at(-1)).toMatchObject({ text: 'Yes.', state: 'done' });
  });
});

describe('coming back', () => {
  it('goes on with the last conversation', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', greeting: 'Hello!' });
    await demo.client().send('Open today?');
    const again = demo.client();
    await again.load();
    expect(said(again)).toEqual(['assistant: Hello!', 'user: Open today?', 'assistant: Yes.']);
    expect(again.getState().history?.items).toHaveLength(1);
    await again.send('And tomorrow?');
    expect(demo.asked.filter((asked) => asked.path === '/demo/sessions')).toHaveLength(1);
    expect(again.getState().conversation?.messageCount).toBe(5);
  });

  it('starts anew when the last conversation is old, but keeps it at hand', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', greeting: 'Hello!' });
    await demo.client().send('Open today?');
    vi.setSystemTime(Date.now() + 25 * 3_600_000);
    const again = demo.client();
    await again.load();
    expect(said(again)).toEqual(['assistant: Hello!']);
    const old = again.getState().history?.items[0]?.id as string;
    await again.openConversation(old);
    expect(said(again)).toHaveLength(3);
    again.startNew();
    expect(said(again)).toEqual(['assistant: Hello!']);
    expect(again.getState().conversation).toBeNull();
  });

  it('starts anew when the page asks for it before anything is loaded', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', greeting: 'Hello!' });
    const first = demo.client();
    await first.send('Open today?');
    const again = demo.client();
    again.startNew();
    await again.load();
    expect(said(again)).toEqual(['assistant: Hello!']);
    expect(again.getState().history?.items).toHaveLength(1);
    await again.send('And tomorrow?');
    expect(said(again)).toHaveLength(3);
    expect(again.getState().conversation?.id).not.toBe(first.getState().conversation?.id);
  });

  it('keeps the place only for this tab when the bot does not show earlier conversations', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', features: { history: false } });
    const first = demo.client();
    await first.send('Open today?');
    expect(local.length).toBe(0);
    expect(session.getItem('wizmoni:demo:place')).toBe(first.getState().conversation?.id);
    const again = demo.client();
    await again.load();
    expect(said(again)).toHaveLength(3);
  });

  it('loads older messages in front of the others', async () => {
    const demo = watchedDemo({ answer: ({ text }) => `Re: ${text}`, greeting: 'Hello!' });
    const first = demo.client();
    for (let index = 0; index < 20; index += 1) await first.send(`q${index}`);
    const again = demo.client();
    await again.load();
    expect(again.getState()).toMatchObject({ more: true });
    expect(again.getState().items).toHaveLength(30);
    await again.loadEarlier();
    expect(again.getState()).toMatchObject({ more: false });
    expect(said(again)).toEqual(said(first));
  });

  it('forgets everything when the person signs out', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', greeting: '' });
    const client = demo.client();
    await client.send('Open today?');
    await client.signOut();
    expect(local.length + session.length).toBe(0);
    expect(client.getState()).toMatchObject({ phase: 'ready', items: [], conversation: null, history: null });
    expect(demo.paths()).toContain('DELETE /session');
  });
});

describe('people your site has signed in', () => {
  it('chat with the session of your server, which is asked for again in time', async () => {
    const demo = watchedDemo({ signIn: 'required', answer: () => 'Yes.' });
    let opened = 0;
    const getSession = () => {
      opened += 1;
      return { ...demo.server.openSession({ id: 'u1' }), expiresAt: new Date(Date.now() + 600_000).toISOString() };
    };
    const client = demo.client({ getSession });
    await client.load();
    expect(client.getState()).toMatchObject({ phase: 'ready', signedIn: true });
    await client.send('one');
    expect(opened).toBe(1);
    vi.setSystemTime(Date.now() + 560_000);
    await client.send('two');
    expect(opened).toBe(2);
    expect(local.getItem('wizmoni:demo:visitor')).toBeNull();
    demo.once(isSend, () => problem(401, 'authentication', 'session_expired'));
    await client.send('three');
    expect(opened).toBe(3);
    expect(client.getState().items.at(-1)).toMatchObject({ text: 'Yes.', state: 'done' });
    expect(client.getState().history?.items ?? []).toHaveLength(1);
  });

  it('are asked to sign in when nobody is, and may write as soon as they have', async () => {
    const demo = watchedDemo({ signIn: 'required', answer: () => 'Yes.' });
    let user: string | null = null;
    const client = demo.client({ getSession: () => (user ? demo.server.openSession({ id: user }) : null) });
    await client.load();
    expect(client.getState().phase).toBe('signed-out');
    await client.send('Hello?');
    expect(client.getState().items.at(-1)).toMatchObject({ state: 'failed', problem: { code: 'sign_in_required' } });
    user = 'u1';
    await client.identityChanged();
    expect(client.getState()).toMatchObject({ phase: 'ready', signedIn: true });
  });

  it('are visitors where the bot talks with everybody and nobody is signed in', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.' });
    const fetcher = vi.fn(async (input: string, init: RequestInit) => (input.endsWith('/api/wizmoni-session') ? new Response(null, { status: 401 }) : demo.fetch(input, init)));
    const client = demo.client({ sessionUrl: 'https://shop.example.com/api/wizmoni-session', fetch: fetcher });
    await client.send('Hello?');
    expect(client.getState()).toMatchObject({ phase: 'ready', signedIn: false });
    const asked = fetcher.mock.calls.filter(([input]) => input.includes('shop.example.com'));
    expect(asked).toHaveLength(1);
    expect(asked[0]?.[1]).toMatchObject({ method: 'POST' });
  });

  it('hear about it when your server answers with something else', async () => {
    const demo = watchedDemo();
    const client = demo.client({ getSession: () => ({ token: 'eyJhbGciOi' }) });
    await client.load();
    expect(client.getState()).toMatchObject({ phase: 'failed', problem: { code: 'failed', message: expect.stringContaining('sessions.create()') as string } });
  });
});

describe('with your team', () => {
  it('what they write arrives by itself and counts as unread until somebody looks', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.', greeting: '' });
    const client = demo.client();
    const heard: string[] = [];
    const moves: string[] = [];
    client.on('message', (item) => heard.push(`${item.author}: ${item.text}`));
    client.on('conversation', ({ status }) => moves.push(status));
    const disconnect = client.connect();
    client.setVisible(true);
    await client.send('Hello?');
    expect(client.getState().unread).toBe(0);
    client.setVisible(false);
    expect(await client.askForPerson()).toBe(true);
    demo.server.writeAsTeam('Hi, Mina here.', { name: 'Mina' });
    await until(client, () => client.getState().unread === 1);
    expect(said(client)).toEqual(['user: Hello?', 'assistant: Yes.', 'event: handoff', 'agent: Hi, Mina here.']);
    expect(heard).toEqual(['Wiz: Yes.', 'Mina: Hi, Mina here.']);
    expect(moves).toEqual(['open', 'handoff']);
    client.setVisible(true);
    expect(client.getState().unread).toBe(0);
    await client.send('Thanks');
    expect(said(client).at(-1)).toBe('user: Thanks');
    await client.finish();
    expect(client.getState().conversation?.status).toBe('closed');
    disconnect();
  });

  it('a page opened later hears about an answer without being opened', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.' });
    const first = demo.client();
    await first.send('Hello?');
    await first.askForPerson();
    demo.server.writeAsTeam('Still there?');
    const next = demo.client();
    const disconnect = next.connect();
    await next.catchUp();
    expect(next.getState().phase).toBe('ready');
    expect(said(next).at(-1)).toBe('agent: Still there?');
    demo.server.writeAsTeam('Hello?');
    await until(next, () => next.getState().unread === 1);
    disconnect();
    const stranger = watchedDemo().client();
    await stranger.catchUp();
    expect(stranger.getState().phase).toBe('ready');
  });
});

describe('a rating', () => {
  it('shows at once and is taken back when it was refused', async () => {
    const demo = watchedDemo({ answer: () => 'Yes.' });
    const client = demo.client();
    await client.send('Hello?');
    const answer = client.getState().items.at(-1)?.id as string;
    expect(await client.rate(answer, 'up')).toBe(true);
    expect(client.getState().items.at(-1)?.rating).toBe('up');
    demo.once((asked) => asked.path.endsWith('/rating'), () => problem(403, 'permission', 'feature_off'));
    const rating = client.rate(answer, 'down');
    expect(client.getState().items.at(-1)?.rating).toBe('down');
    expect(await rating).toBe(false);
    expect(client.getState().items.at(-1)?.rating).toBe('up');
  });
});
