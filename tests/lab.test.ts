import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Call, Order, Showing } from '../src/core/lab/protocol';
import type { HeadlessPart, ServerPart } from '../src/core/manifest';
import { argumentsOf, samplesOf } from '../src/core/lab/arrange';
import { DemoServer } from '../src/features/bots/demo/server';
import { manifest } from '../src/manifest';
import type { Lab } from './helpers/lab';
import { LAB_VERSION, labScripts, openLab } from './helpers/lab';

const said = manifest(LAB_VERSION);
const [bots] = said.products as [(typeof said.products)[number]];
const own = bots.parts.find((part): part is HeadlessPart => part.kind === 'headless') as HeadlessPart;

let scripts: string[] = [];
let lab: Lab;

beforeAll(async () => void (scripts = await labScripts()), 30_000);
afterEach(() => lab.end());

const show = (part: string, more: Partial<Showing> = {}): Order => ({ type: 'show', showing: { product: 'bots', part, language: 'en', page: { kind: 'shop', mode: 'light' }, settings: {}, ...more } });
const chatIn = ({ document }: Lab) => document.querySelector('wizmoni-chat')?.shadowRoot as ShadowRoot;

describe('the simulator', () => {
  it('says who it is, and has every part of the manifest', async () => {
    lab = await openLab(scripts);
    const [ready] = lab.all('ready');
    expect(ready).toMatchObject({ protocol: 1, version: LAB_VERSION, pages: ['shop', 'help', 'app', 'blank', 'picture'], phones: ['plain', 'iphone', 'iphoneSmall', 'pixel', 'galaxy'] });
    expect([...(ready?.products.bots ?? [])].sort()).toEqual(bots.parts.map((part) => part.id).sort());
  });

  it('puts the chat on a page, follows its settings and tells what happens', async () => {
    lab = await openLab(scripts);
    lab.order(show('chat', { settings: { title: 'Ask Acme', preset: 'forest' } }));
    await lab.heard('event', (event) => event.name === 'ready');
    expect(lab.document.querySelector('.made-up.shop')?.textContent).toContain('Light for long evenings');
    expect(chatIn(lab).querySelector('.root')?.getAttribute('data-preset')).toBe('forest');

    lab.order(show('chat', { settings: { title: 'Ask us', preset: 'paper', slots: { footer: '<small>Ours</small>' }, renderMessage: "(message) => message.role === 'assistant' ? `${message.text.length} letters` : null" } }));
    lab.order({ type: 'act', act: 'ask', text: 'What does it cost?' });
    const answer = await lab.heard('event', (event) => event.name === 'message');
    expect(answer.detail).toMatchObject({ role: 'assistant' });
    expect(chatIn(lab).querySelector('.root')?.getAttribute('data-preset')).toBe('paper');
    expect(chatIn(lab).textContent).toContain('Ask us');
    expect(lab.document.querySelector('wizmoni-chat [slot="footer"]')?.textContent).toBe('Ours');
    expect(lab.document.querySelectorAll('wizmoni-chat')).toHaveLength(1);
    expect(lab.all('request').map(({ request }) => `${request.method} ${request.path.replace(/c_[0-9a-f]+/, 'ID')}`)).toEqual(expect.arrayContaining(['GET /v1/chat/demo/config', 'POST /v1/chat/messages']));
    expect(lab.all('state').at(-1)?.state).toMatchObject({ isOpen: true, signedIn: false });
  });

  it('shows the chat whatever pages are named, for its own page has no address', async () => {
    lab = await openLab(scripts);
    const subject = { bot: { id: 'b1', name: 'Real' }, appearance: { pages: ['/nowhere'] } };
    lab.order(show('chat', { subject, settings: { pages: ['/checkout/*'], title: 'Ask us' } }));
    await lab.heard('event', (event) => event.name === 'ready');
    const frame = () => chatIn(lab).querySelector<HTMLElement>('.root');
    expect(frame()?.hidden).toBe(false);
    lab.order(show('chat', { subject, settings: { title: 'Ask Acme' } }));
    await vi.waitFor(() => expect(chatIn(lab).textContent).toContain('Ask Acme'));
    expect(frame()?.hidden).toBe(false);
  });

  it('says whether the chat is open after its layout changed', async () => {
    lab = await openLab(scripts);
    lab.order(show('chat'));
    await lab.heard('event', (event) => event.name === 'ready');
    expect(lab.all('state').at(-1)?.state.isOpen).toBe(false);
    for (const [layout, isOpen] of [['inline', true], ['sidebar', false], ['page', true]] as const) {
      lab.order(show('chat', { settings: { layout } }));
      await vi.waitFor(() => expect(lab.all('state').at(-1)?.state.isOpen, layout).toBe(isOpen));
    }
  });

  it('shows an invitation as soon as it is written, also after a talk', async () => {
    lab = await openLab(scripts);
    lab.order(show('chat'));
    await lab.heard('event', (event) => event.name === 'ready');
    const invitation = () => {
      const teaser = chatIn(lab).querySelector<HTMLElement>('.teaser');
      return teaser?.hidden ? null : teaser?.textContent;
    };
    lab.order(show('chat', { settings: { teaser: 'Need a hand?' } }));
    await vi.waitFor(() => expect(invitation()).toBe('Need a hand?'));
    lab.order(show('chat', { settings: { teaser: 'Need a hand?', title: 'Acme' } }));
    await vi.waitFor(() => expect(chatIn(lab).textContent).toContain('Acme'));
    expect(invitation()).toBe('Need a hand?');
    lab.order({ type: 'act', act: 'ask', text: 'What does it cost?' });
    await lab.heard('event', (event) => event.name === 'message');
    expect(invitation()).toBeNull();
    lab.order({ type: 'act', act: 'close' });
    lab.order(show('chat', { settings: { teaser: 'Which lamp fits?', title: 'Acme' } }));
    await vi.waitFor(() => expect(invitation()).toBe('Which lamp fits?'));
    const chat = lab.document.querySelector('wizmoni-chat');
    lab.order(show('chat', { settings: { teaser: 'Which lamp fits my desk?', title: 'Acme' } }));
    await vi.waitFor(() => expect(invitation()).toBe('Which lamp fits my desk?'));
    expect(lab.document.querySelector('wizmoni-chat')).toBe(chat);
  });

  it('refuses a message, loses the line and goes on', async () => {
    lab = await openLab(scripts);
    lab.order(show('chat'));
    await lab.heard('event', (event) => event.name === 'ready');
    lab.order({ type: 'act', act: 'refuse', text: 'daily_limit' });
    lab.order({ type: 'act', act: 'ask', text: 'Hello' });
    expect((await lab.heard('event', (event) => event.name === 'problem')).detail).toMatchObject({ code: 'daily_limit' });
    lab.order({ type: 'act', act: 'away' });
    lab.order({ type: 'act', act: 'ask', text: 'What does it cost?' });
    await lab.heard('state', ({ state }) => state.activity === 'waiting');
    lab.order({ type: 'act', act: 'back' });
    await lab.heard('event', (event) => event.name === 'message');
  });

  it('signs in whoever the page is shown with', async () => {
    lab = await openLab(scripts);
    const person = { id: 'user-42', name: 'Wizard' };
    lab.order(show('chat', { person, subject: { signIn: 'required' } }));
    lab.order({ type: 'act', act: 'ask', text: 'What does it cost?' });
    await lab.heard('event', (event) => event.name === 'message');
    expect(lab.all('state').at(-1)?.state.signedIn).toBe(true);
    expect(lab.document.querySelector('.made-up')?.textContent).toContain('Wizard');
    const chat = () => lab.document.querySelector('wizmoni-chat');
    const another = async (order: Order) => {
      const before = chat();
      lab.order(order);
      await vi.waitFor(() => expect(chat()).not.toBe(before));
      lab.news.splice(0);
      lab.order({ type: 'act', act: 'ask', text: 'Hello' });
      await lab.heard('event', (event) => event.name === 'message');
      return lab.all('state').at(-1)?.state.signedIn;
    };
    expect(await another({ type: 'act', act: 'visitor' })).toBe(true);
    expect(await another(show('chat', { subject: { signIn: 'optional' } }))).toBe(false);
    expect(lab.document.querySelector('.made-up')?.textContent).not.toContain('Wizard');
    expect(lab.document.querySelectorAll('wizmoni-chat')).toHaveLength(1);
  });

  it('runs a design of your own, and says what is wrong with it', async () => {
    lab = await openLab(scripts);
    const { files } = own.faces[0] as HeadlessPart['faces'][number];
    lab.order(show('own', { settings: { script: files.code, css: files.css }, page: { kind: 'blank', mode: 'dark' } }));
    await lab.heard('state');
    expect(lab.document.querySelector('.made-up .own-chat-field')).toBeTruthy();
    expect([...lab.document.querySelectorAll('style')].map((style) => /@media \([^)]*\) \{\s*\.own-chat/.exec(style.textContent ?? '')?.[0]).filter(Boolean)).toEqual(['@media (min-width: 0px) {\n  .own-chat']);
    lab.order(show('own', { settings: { script: "export function mountChat() { throw new Error('My own mistake'); }", css: '' } }));
    expect((await lab.heard('problem')).message).toBe('My own mistake');
    lab.order(show('own', { settings: { script: 'export function mountChat( {', css: '' } }));
    expect((await lab.heard('problem', ({ message }) => message !== 'My own mistake')).message).toBeTruthy();
  });

  it('opens no page a link leads to', async () => {
    lab = await openLab(scripts);
    lab.order(show('chat', { settings: { slots: { footer: '<a href="https://example.com/terms">Terms</a>' } } }));
    await lab.heard('event', (event) => event.name === 'ready');
    lab.document.querySelector<HTMLAnchorElement>('wizmoni-chat a')?.click();
    expect((await lab.heard('link')).href).toBe('https://example.com/terms');
  });

  it('carries the requests of a real bot through the port', async () => {
    lab = await openLab(scripts);
    lab.order(show('chat', { live: { apiUrl: 'https://api.example.com', bot: 'b1', publishableKey: 'wzpk_1' } }));
    const asked = await lab.heard('relay');
    expect(asked).toMatchObject({ method: 'GET', url: 'https://api.example.com/v1/chat/b1/config' });
    expect(Object.fromEntries(asked.headers)).toMatchObject({ 'x-wizmoni-key': 'wzpk_1' });
    const bytes = new TextEncoder().encode(JSON.stringify({ bot: { id: 'b1', name: 'Real', description: '' }, signIn: 'optional', language: 'en', greeting: 'Hello from the real one', starters: [], features: { files: true, rating: true, history: true, person: true }, limits: { message: 100, files: 1, imageBytes: 1, fileBytes: 1, totalBytes: 1 }, privacyUrl: null, appearance: { preset: 'aurora', mode: 'auto', accent: '', layout: 'bubble', corner: 'bottom-right', draggable: false, title: 'Real', subtitle: '', avatarUrl: '', teaser: '' } }));
    lab.order({ type: 'answer', id: asked.id, status: 200, headers: [['content-type', 'application/json']] });
    lab.order({ type: 'piece', id: asked.id, bytes: bytes.slice(0, 40) });
    lab.order({ type: 'piece', id: asked.id, bytes: bytes.slice(40) });
    lab.order({ type: 'end', id: asked.id });
    await lab.heard('event', (event) => event.name === 'ready');
    expect(chatIn(lab).textContent).toContain('Hello from the real one');
  });

  it('talks to a real bot, and leaves an answer it has read to its end', async () => {
    const real = new DemoServer({ id: 'b1', name: 'Real', thinkMs: 1, wordMs: 0 });
    lab = await openLab(scripts);
    lab.carry(real.fetch);
    lab.order(show('chat', { live: { apiUrl: real.setup.apiUrl, bot: 'b1', publishableKey: 'wzpk_1' } }));
    lab.order({ type: 'act', act: 'ask', text: 'What does it cost?' });
    expect((await lab.heard('event', (event) => event.name === 'message')).detail).toMatchObject({ role: 'assistant' });
    const sent = lab.all('relay').find(({ method, url }) => method === 'POST' && url.endsWith('/v1/chat/messages'));
    await lab.heard('forget', ({ id }) => id === sent?.id);
    lab.order({ type: 'piece', id: sent?.id ?? '', bytes: new Uint8Array(1) });
    lab.order({ type: 'end', id: sent?.id ?? '' });
    lab.order({ type: 'act', act: 'close' });
    await lab.heard('event', (event) => event.name === 'close');
    expect(lab.all('problem')).toEqual([]);
  });
});

describe('the calls of a server', () => {
  const call = (id: string, asked: Call, isDry = false): Order => ({ type: 'call', id, call: asked, isDry });

  it('shows the request without sending it', async () => {
    lab = await openLab(scripts);
    lab.order(show('whatsapp'));
    lab.order(call('dry', { on: 'bot', path: 'whatsapp.send', args: ['+31612345678', 'Only looked at'], gives: 'value' }, true));
    const result = await lab.heard('result', (item) => item.id === 'dry');
    if (result.kind !== 'request') throw new Error(result.kind);
    expect(result.requests).toHaveLength(1);
    expect(result.requests[0]).toMatchObject({ method: 'POST', path: '/v1/bots/demo/whatsapp/messages', body: { to: '+31612345678', message: { type: 'text', text: 'Only looked at' } } });
    expect(result.requests[0]?.headers['idempotency-key']).toBeTruthy();
    expect(lab.document.querySelector('.wa-phone')?.textContent).not.toContain('Only looked at');
  });

  it('draws what a call does where people see it', async () => {
    lab = await openLab(scripts);
    lab.order(show('whatsapp'));
    lab.order(call('sent', { on: 'bot', path: 'whatsapp.send', args: ['+31612345678', 'Your order is ready.'], gives: 'value' }));
    await lab.heard('result', (item) => item.id === 'sent' && item.kind === 'value');
    expect(lab.document.querySelector('.wa-phone')?.textContent).toContain('Your order is ready.');
    lab.order(show('slack'));
    lab.order(call('told', { on: 'bot', path: 'slack.notify', args: [{ title: 'Nightly import', tone: 'info' }], gives: 'value' }));
    await lab.heard('result', (item) => item.id === 'told' && item.kind === 'value');
    expect(lab.document.querySelector('.channel')?.textContent).toContain('Nightly import');
    expect(lab.document.querySelector('.wa-phone')).toBeNull();
  });

  it('shows WhatsApp on the phone the console asks for, and keeps what is being written', async () => {
    lab = await openLab(scripts);
    const page = { kind: 'blank', mode: 'light' } as const;
    const find = (selector: string) => lab.document.querySelector<HTMLElement>(selector);
    lab.order(show('whatsapp', { page }));
    await vi.waitFor(() => expect(find('.ph.is-ios .ph-status.is-island')).toBeTruthy());
    (find('.wa-compose input') as HTMLInputElement).value = 'Half a senten';
    lab.order(show('whatsapp', { page: { ...page, phone: { kind: 'pixel', mode: 'dark' } } }));
    await vi.waitFor(() => expect(find('.ph.is-android .ph-status.is-punch')).toBeTruthy());
    expect((find('.wa-compose input') as HTMLInputElement).value).toBe('Half a senten');
    expect([find('.lab-view')?.dataset.chat, lab.document.documentElement.dataset.page]).toEqual(['dark', 'light']);
    lab.order(show('whatsapp', { page: { ...page, phone: { kind: 'iphoneSmall', mode: 'light' } } }));
    await vi.waitFor(() => expect(find('.ph.has-button')).toBeTruthy());
    lab.order(show('whatsapp', { page: { ...page, phone: { kind: 'plain', mode: 'light' }, mode: 'dark' } }));
    await vi.waitFor(() => expect(find('.ph')).toBeNull());
    expect(find('.wa-phone')?.textContent).toContain('Trial, nothing is sent');
    expect(lab.document.documentElement.dataset.page).toBe('dark');
    lab.order(show('whatsapp', { page: { ...page, phone: { kind: 'a phone of tomorrow', mode: 'dark' } as never } }));
    await vi.waitFor(() => expect(find('.ph.is-ios')).toBeTruthy());
  });

  it('speaks the language it is shown in when the bot answers in any language', async () => {
    lab = await openLab(scripts);
    const { config } = new DemoServer();
    const phone = () => lab.document.querySelector('.wa-phone')?.textContent;
    lab.order(show('whatsapp', { language: 'tr', subject: { ...config, language: 'auto' } }));
    await vi.waitFor(() => expect(phone()).toContain('Merhaba, siparişim yola çıktı mı?'));
    lab.order(show('whatsapp', { language: 'tr', subject: { ...config, language: 'en' } }));
    await vi.waitFor(() => expect(phone()).toContain('Hi, is my order on its way?'));
  });

  it('writes the phone in the typeface it is handed', async () => {
    lab = await openLab(scripts);
    const taken: unknown[][] = [];
    Object.assign(lab.window, { FontFace: class { constructor(...given: unknown[]) { taken.push(given); } } });
    Object.defineProperty(lab.document, 'fonts', { value: { add: () => undefined } });
    lab.order({ type: 'letters', family: '"Plex", sans-serif', letters: [{ family: 'Plex', weight: '600', range: 'U+0-FF', bytes: new Uint8Array([1]).buffer }] });
    lab.order(show('whatsapp'));
    await vi.waitFor(() => expect(lab.document.querySelector('.wa-phone')).toBeTruthy());
    expect(lab.document.documentElement.style.getPropertyValue('--letters')).toBe('"Plex", sans-serif');
    expect(taken).toMatchObject([['Plex', {}, { weight: '600', unicodeRange: 'U+0-FF' }]]);
  });

  it('answers with the buttons and the list on the phone', async () => {
    lab = await openLab(scripts);
    lab.order(show('whatsapp'));
    const phone = () => lab.document.querySelector<HTMLElement>('.wa-phone') as HTMLElement;
    const press = (label: string) => [...phone().querySelectorAll<HTMLElement>('.wa-press, .wa-row')].find((item) => item.textContent?.includes(label))?.click();
    const send = async (id: string, message: object) => {
      lab.order(call(id, { on: 'bot', path: 'whatsapp.send', args: ['+31612345678', message], gives: 'value' }));
      await lab.heard('result', (item) => item.id === id && item.kind === 'value');
    };
    await send('buttons', { type: 'buttons', header: { type: 'text', text: 'Order 1042' }, text: 'Shall we *deliver* it _tomorrow_?', footer: 'Acme', buttons: [{ id: 'yes', label: 'Yes, please' }, { id: 'no', label: 'Another day' }] });
    await vi.waitFor(() => expect(phone().querySelector('.wa-title')?.textContent).toBe('Order 1042'));
    expect([...phone().querySelectorAll('.wa-bubble b')].map((bold) => bold.textContent)).toContain('deliver');
    expect(phone().querySelector('.wa-footer')?.textContent).toBe('Acme');
    press('Yes, please');
    await vi.waitFor(() => expect([...phone().querySelectorAll('.wa-in')].at(-1)?.textContent).toContain('Yes, please'));
    expect(phone().querySelector('.wa-who small')?.textContent).toBe('typing…');
    await vi.waitFor(() => expect(phone().querySelector('.wa-typing')).toBeNull(), 4_000);
    await send('list', { type: 'list', text: 'When does it suit you?', button: 'Times', sections: [{ title: 'Friday', rows: [{ id: 'a', label: 'Morning', description: 'Between 09:00 and 12:00' }, { id: 'b', label: 'Evening' }] }] });
    await vi.waitFor(() => expect(phone().textContent).toContain('Times'));
    expect(phone().querySelector('.wa-rows')).toBeNull();
    press('Times');
    await vi.waitFor(() => expect(phone().querySelector('.wa-rows')?.textContent).toContain('Between 09:00 and 12:00'));
    press('Morning');
    await vi.waitFor(() => expect([...phone().querySelectorAll('.wa-in')].at(-1)?.textContent).toContain('Morning'));
    expect(phone().querySelector('.wa-rows')).toBeNull();
    await vi.waitFor(() => expect(phone().querySelectorAll('.wa-mark.is-read').length).toBeGreaterThan(2), 6_000);
  }, 20_000);

  it('gives an answer piece by piece, and stops when it is told to', async () => {
    lab = await openLab(scripts);
    lab.order(show('ask'));
    lab.order(call('words', { on: 'bot', path: 'stream', args: ['What does it cost?'], gives: 'answer' }));
    await lab.heard('result', (item) => item.id === 'words' && item.kind === 'done');
    expect(lab.all('result').filter((item) => item.id === 'words').length).toBeGreaterThan(5);
    lab.order(show('events'));
    lab.order(call('listening', { on: 'client', path: 'events.stream', args: [], gives: 'events' }));
    lab.order({ type: 'act', act: 'whatsapp' });
    await lab.heard('result', (item) => item.id === 'listening' && item.kind === 'item');
    lab.order({ type: 'stop', id: 'listening' });
    await lab.heard('result', (item) => item.id === 'listening' && item.kind === 'done');
    expect(lab.document.querySelector('.feed')?.textContent).toContain('message.created');
  });

  it('says what was refused', async () => {
    lab = await openLab(scripts);
    lab.order(show('conversations'));
    lab.order(call('missing', { on: 'bot', path: 'conversations.close', args: ['c_nobody'], gives: 'value' }));
    expect(await lab.heard('result', (item) => item.id === 'missing')).toMatchObject({ kind: 'failed', error: { code: 'conversation_not_found', status: 404 } });
    lab.order(call('unknown', { on: 'bot', path: 'conversations.fly', args: [], gives: 'value' }));
    expect(await lab.heard('result', (item) => item.id === 'unknown')).toMatchObject({ kind: 'failed', error: { message: 'This version of the SDK has no conversations.fly().' } });
    lab.order(show('boards'));
    expect((await lab.heard('problem')).message).toBe('This version of the SDK has no boards.');
  });

  it.each(['en', 'tr'] as const)('works with the values every form starts with in %s', async (language) => {
    lab = await openLab(scripts);
    const parts = bots.parts.filter((part): part is ServerPart => part.kind === 'server');
    for (const part of parts) {
      lab.order(show(part.id, { language }));
      for (const [index, { call: path, on, args, gives, fields }] of part.operations.entries()) {
        if (gives === 'events' || /delete|erase|revoke/i.test(path)) continue;
        const id = `${part.id}-${index}`;
        lab.order(call(id, { on, path, args: argumentsOf({ args }, samplesOf(fields, language)), gives }));
        const result = await lab.heard('result', (item) => item.id === id && item.kind !== 'item');
        expect(result.kind, `${path}: ${JSON.stringify(result)}`).not.toBe('failed');
      }
    }
  }, 30_000);
});

describe('the checks of a release', () => {
  /** The numbers of the checks that are to run, from what the simulator says it has. */
  const numbersOf = async (fits: (check: string, chapter: string) => boolean): Promise<number[]> => {
    lab.order({ type: 'check', id: 'asked', product: bots, speed: 0 });
    const { chapters } = await lab.heard('checking', ({ id }) => id === 'asked');
    lab.order({ type: 'stop', id: 'asked' });
    await lab.heard('checked', ({ id }) => id === 'asked');
    return chapters.flatMap(({ name, checks }) => checks.map((check) => fits(check.name.en, name.en))).flatMap((isWanted, index) => (isWanted ? [index] : []));
  };
  const resultsOf = (run: string) => lab.all('check').filter(({ id }) => id === run);

  it.each([['in a wide window', false], ['on a phone', true]] as const)('all pass %s', async (_, isPhone) => {
    lab = await openLab(scripts);
    lab.window.matchMedia = ((media: string) => ({ media, matches: isPhone && media === '(max-width: 480px)', addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof matchMedia;
    lab.order({ type: 'check', id: 'c', product: bots });
    const { count, chapters } = await lab.heard('checking');
    for (let seen = -1, since = Date.now(); !lab.all('checked').length && Date.now() - since < 7_000; ) {
      if (lab.all('check').length !== seen) since = Date.now();
      seen = lab.all('check').length;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const results = lab.all('check').map(({ check }) => check);
    expect(results.filter(({ ok }) => !ok).map(({ name, detail }) => `${name.en}: ${detail}`)).toEqual([]);
    expect(results).toHaveLength(count);
    expect(count).toBeGreaterThan(80);
    expect(chapters.flatMap(({ checks }) => checks.map(({ name }) => name))).toEqual(results.map(({ name }) => name));
    expect(chapters.flatMap(({ name, about, checks }) => [name, about, ...checks.flatMap((check) => [check.name, ...(check.about ? [check.about] : [])])]).filter((words) => !words?.en || !words.tr)).toEqual([]);
    expect(new Set(chapters.map(({ name }) => name.tr)).size).toBe(chapters.length);
    expect(lab.news.filter(({ type }) => type === 'trying' || type === 'check').map((news) => `${news.type} ${(news as { index: number }).index}`)).toEqual(results.flatMap((_, index) => [`trying ${index}`, `check ${index}`]));
    expect(lab.document.querySelector('.made-up, .lab-hand, .lab-title, .lab-call, .lab-view')).toBeNull();
  }, 60_000);

  it('find a version whose manifest says more than it can do', async () => {
    lab = await openLab(scripts);
    const [first] = bots.parts;
    const product = { ...bots, parts: [{ ...first, options: [], texts: { option: 'texts', languages: [] }, theme: { option: 'theme', prefix: 'theme-', groups: [], tokens: [], presets: [{ value: 'neon', label: { en: 'Neon', tr: 'Neon' } }] } }] } as unknown as typeof bots;
    lab.order({ type: 'check', id: 'c', product });
    const neon = await lab.heard('check', ({ check }) => check.name.en.includes('Neon'));
    expect(neon.check).toMatchObject({ ok: false });
    lab.order({ type: 'stop', id: 'c' });
    await lab.heard('checked');
  }, 20_000);

  it('can be watched: with a chapter to read first, a page around the chat and somebody who writes', async () => {
    lab = await openLab(scripts);
    const only = await numbersOf((check, chapter) => ['Layouts', 'Place and dragging', 'The conversation', 'Slack notices and tickets'].includes(chapter) || check.includes('Paper') || check === 'A plain conversation');
    lab.order({ type: 'check', id: 'c', product: bots, speed: 25, language: 'tr', only });
    const seen = new Set<string>();
    const look = setInterval(() => {
      const { document } = lab;
      seen.add(document.querySelector('.lab-title h1')?.textContent ?? '');
      if (document.querySelector('.lab-hand.is-down')) seen.add('hand');
      if (document.querySelector('.made-up header')?.textContent?.includes('Lambalar')) seen.add('page');
      if (document.querySelector('.lab-call')?.textContent?.startsWith('await bot.slack.notify(') && document.querySelector('.lab-view')) seen.add('call');
      const { value } = document.querySelector('wizmoni-chat')?.shadowRoot?.querySelector('textarea') ?? { value: '' };
      if (value && value !== 'Siparişim nerede?' && 'Siparişim nerede?'.startsWith(value)) seen.add('letters');
    }, 5);
    await lab.heard('checked', ({ id }) => id === 'c', 30_000);
    clearInterval(look);
    expect(resultsOf('c').filter(({ check }) => !check.ok).map(({ check }) => `${check.name.en}: ${check.detail}`)).toEqual([]);
    expect(resultsOf('c').map(({ index }) => index)).toEqual(only);
    expect([...seen]).toEqual(expect.arrayContaining(['Yerleşimler', 'Konuşma', 'hand', 'page', 'letters', 'call']));
    expect(lab.document.querySelector('.made-up, .lab-hand, .lab-title, .lab-call, .lab-view')).toBeNull();
  }, 40_000);

  it('stand still, go on faster, and get to the end at once when nobody watches any more', async () => {
    lab = await openLab(scripts);
    const only = await numbersOf((_, chapter) => chapter === 'Languages');
    lab.order({ type: 'check', id: 'c', product: bots, speed: 0, only });
    await lab.heard('trying', ({ id }) => id === 'c');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(resultsOf('c')).toHaveLength(0);
    expect(lab.document.querySelector('.lab-title h1')?.textContent).toBe('Languages');
    lab.order({ type: 'speed', id: 'c', speed: 40 });
    await lab.heard('check', ({ id }) => id === 'c');
    lab.order({ type: 'speed', id: 'c', speed: 0.01 });
    lab.order({ type: 'speed', id: 'c', speed: null });
    await lab.heard('checked', ({ id }) => id === 'c');
    expect(resultsOf('c').map(({ check }) => check.ok)).toEqual(only.map(() => true));
  }, 20_000);
});
