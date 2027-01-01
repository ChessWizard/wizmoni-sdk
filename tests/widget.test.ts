// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatItem } from '../src/chat';
import { createChat, defineChat } from '../src/chat';
import { problem } from './helpers/fake-api';
import { isSend, watchedDemo } from './helpers/demo';
import { freshPage, inside, shownChat, wait } from './helpers/page';

let kept: { local: Storage; session: Storage };

beforeEach(() => {
  kept = freshPage();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  for (const chat of document.querySelectorAll('wizmoni-chat')) (chat).destroy();
});

describe('a chat on the page', () => {
  it('waits closed in its corner until somebody opens it', async () => {
    const { chat, launcher, get, demo } = await shownChat();
    expect(document.body.lastElementChild).toBe(chat);
    expect(launcher.getAttribute('aria-expanded')).toBe('false');
    expect(get('.panel').hasAttribute('inert')).toBe(true);
    expect(demo.paths()).toEqual(['GET /demo/config']);
    launcher.click();
    expect(chat.isOpen).toBe(true);
    await wait(() => expect(launcher.getAttribute('aria-expanded')).toBe('true'));
    expect(get('.panel').hasAttribute('inert')).toBe(false);
    launcher.click();
    expect(chat.isOpen).toBe(false);
  });

  it('is there at once, without fading in from its plain parts', async () => {
    const demo = watchedDemo();
    const { frame } = inside(createChat({ ...demo.server.setup, fetch: demo.fetch }));
    const changes: string[][] = [];
    const watcher = new MutationObserver((records) => {
      const names = records.map(({ attributeName }) => attributeName ?? '').filter((name) => name === 'hidden' || name === 'data-still');
      if (names.length) changes.push(names);
    });
    watcher.observe(frame, { attributes: true });
    expect(frame.hidden && frame.hasAttribute('data-still')).toBe(true);
    await wait(() => expect(changes).toEqual([['hidden'], ['data-still']]));
    expect(frame.hidden || frame.hasAttribute('data-still')).toBe(false);
    watcher.disconnect();
  });

  it('greets, suggests questions and answers', async () => {
    const { chat, get, texts, button, demo } = await shownChat({ open: true });
    expect(texts('.hello')).toEqual(['Hi! I am Wiz. Ask me about orders, returns or prices.']);
    expect(texts('.starters button')).toEqual(['Where is my order?', 'How do I return something?', 'What does it cost?']);
    button('Where is my order?').click();
    await wait(() => expect(texts('.row[data-role="assistant"] th')).toEqual(['Step', 'When']));
    expect(texts('.row[data-role="user"] p')).toEqual(['Where is my order?']);
    expect(get('.panel').hasAttribute('data-fresh')).toBe(false);
    expect(chat.client?.getState().items.map((item) => item.role)).toEqual(['assistant', 'user', 'assistant']);
    expect(demo.asked.filter(isSend)).toHaveLength(1);
  });

  it('keeps nothing about a person who has not written', async () => {
    const { launcher, frame } = await shownChat();
    launcher.click();
    await wait(() => expect(frame.hasAttribute('data-open')).toBe(true));
    expect([...Array(kept.local.length).keys()].map((index) => kept.local.key(index))).toEqual([]);
    expect([...Array(kept.session.length).keys()].map((index) => kept.session.key(index))).toEqual(['wizmoni:demo:look']);
  });

  it('tells the page what happens', async () => {
    const heard: string[] = [];
    for (const type of ['ready', 'open', 'message', 'conversation', 'close'] as const) document.addEventListener(`wizmoni:${type}`, () => heard.push(type), { once: true });
    const { chat } = await shownChat();
    await wait(() => expect(heard).toEqual(['ready']));
    const messages: ChatItem[] = [];
    const stop = chat.on('message', (message) => messages.push(message));
    chat.ask('Hello');
    await wait(() => expect(messages.map((message) => message.text)).toEqual(['Hello! 👋 What can I do for you?']));
    stop();
    chat.close();
    expect(heard).toEqual(['ready', 'open', 'conversation', 'message', 'close']);
  });

  it('counts answers that nobody has seen, and shows the last one', async () => {
    const { chat, launcher, texts, isShown, demo } = await shownChat({ open: true });
    chat.ask('I need a person');
    await wait(() => expect(chat.client?.getState().conversation?.status).toBe('handoff'));
    chat.close();
    demo.server.writeAsTeam('Mina here, how can I help?');
    await wait(() => expect(texts('.badge')).toEqual(['1']));
    expect(launcher.getAttribute('aria-label')).toBe('Open the chat, Wiz, New messages: 1');
    expect(isShown('.teaser')).toBe(true);
    expect(texts('.teaser b, .teaser span')).toEqual(['Mina', 'Mina here, how can I help?']);
    chat.open();
    await wait(() => expect(texts('.badge')).toEqual(['']));
    expect(isShown('.teaser')).toBe(false);
  });

  it('invites once, and not again after it was closed', async () => {
    const first = await shownChat({ teaser: 'Need a hand?', teaserAfterMs: 5 });
    expect(first.isShown('.teaser')).toBe(false);
    await wait(() => expect(first.isShown('.teaser')).toBe(true));
    first.get('.teaser .icon-button').click();
    await wait(() => expect(first.isShown('.teaser')).toBe(false));
    first.chat.destroy();
    const second = await shownChat({ teaser: 'Need a hand?', teaserAfterMs: 5 });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(second.isShown('.teaser')).toBe(false);
  });

  it('brings an invitation the page gives later, once as well', async () => {
    const { chat, get, isShown, texts } = await shownChat();
    chat.configure({ teaser: 'Questions about prices?', teaserAfterMs: 5 });
    await wait(() => expect(isShown('.teaser')).toBe(true));
    chat.configure({ teaser: 'A question about your order?' });
    await wait(() => expect(texts('.teaser span')).toEqual(['A question about your order?']));
    get('.teaser .icon-button').click();
    await wait(() => expect(isShown('.teaser')).toBe(false));
    chat.configure({ teaser: 'Still here?', teaserAfterMs: 0 });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(isShown('.teaser')).toBe(false);
  });

  it('invites nobody who has the chat open already', async () => {
    const { chat, isShown } = await shownChat({ open: true, teaser: 'Need a hand?', teaserAfterMs: 5 });
    chat.close();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(isShown('.teaser')).toBe(false);
  });

  it('closes the note about a message for good, also when two say the same', async () => {
    const { chat, demo, get, isShown, texts } = await shownChat({ open: true });
    chat.ask('I need a person');
    await wait(() => expect(chat.client?.getState().conversation?.status).toBe('handoff'));
    chat.close();
    for (const count of ['1', '2']) {
      demo.server.writeAsTeam('One moment.');
      await wait(() => expect(texts('.badge')).toEqual([count]));
      expect(isShown('.teaser')).toBe(true);
      get('.teaser .icon-button').click();
      await wait(() => expect(isShown('.teaser')).toBe(false));
    }
  });

  it('gives every button a name', async () => {
    const { chat, root, frame, isSeen } = await shownChat({ open: true, privacyUrl: 'https://example.com/privacy' });
    chat.ask('What does it cost?', { files: [new File(['x'], 'note.txt', { type: 'text/plain' })] });
    await wait(() => expect(root.querySelector('.actions')).not.toBeNull());
    for (const button of [...frame.querySelectorAll('button, a')].filter(isSeen)) expect((button.getAttribute('aria-label') || button.textContent || '').trim(), button.outerHTML).not.toBe('');
  });
});

describe('opening and closing', () => {
  it('Escape closes, and the focus goes back to where it was', async () => {
    document.body.innerHTML = '<button data-wizmoni-open>Help</button>';
    const { chat, root, press, field } = await shownChat();
    const trigger = document.querySelector('button') as HTMLButtonElement;
    trigger.focus();
    trigger.click();
    expect(chat.isOpen).toBe(true);
    expect(root.activeElement).toBe(field);
    press('Escape');
    expect(chat.isOpen).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('in a frame it leaves the keyboard to whoever writes in the page around it', async () => {
    const { chat, root } = await shownChat();
    vi.stubGlobal('parent', {});
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    chat.open();
    chat.open();
    expect(root.activeElement).toBeNull();
    chat.close();
    hasFocus.mockReturnValue(true);
    chat.open();
    expect(root.activeElement?.localName).toBe('textarea');
    hasFocus.mockReturnValue(false);
    chat.close();
    expect(root.activeElement?.localName).toBe('textarea');
  });

  it('buttons of the page open it, ask and close it', async () => {
    document.body.innerHTML = '<a data-wizmoni-ask="What does it cost?" href="/pricing"><b>Prices</b></a><i data-wizmoni-close></i><i data-wizmoni-open data-wizmoni-bot="other"></i>';
    const { chat, texts } = await shownChat();
    document.querySelector<HTMLElement>('[data-wizmoni-bot]')?.click();
    expect(chat.isOpen).toBe(false);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.querySelector('b')?.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    await wait(() => expect(texts('.row[data-role="user"] p')).toEqual(['What does it cost?']));
    document.querySelector<HTMLElement>('[data-wizmoni-close]')?.click();
    expect(chat.isOpen).toBe(false);
  });

  it('Ctrl K opens a bar, and nothing else unless it is asked to', async () => {
    const press = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
    const { chat } = await shownChat();
    press();
    expect(chat.isOpen).toBe(false);
    chat.configure({ layout: 'bar' });
    await wait(() => expect(inside(chat).frame.dataset.layout).toBe('bar'));
    press();
    expect(chat.isOpen).toBe(true);
    press();
    expect(chat.isOpen).toBe(false);
  });

  it('a pop-up covers the page and keeps the keyboard inside', async () => {
    const { get, root, field, press } = await shownChat({ layout: 'popup', open: true });
    expect(get('.panel').getAttribute('aria-modal')).toBe('true');
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    get('.send').removeAttribute('disabled');
    get('.send').focus();
    expect(press('Tab').defaultPrevented).toBe(true);
    expect(root.activeElement).not.toBe(get('.send'));
    press('Tab', { shiftKey: true });
    expect(root.activeElement).toBe(get('.send'));
    field.focus();
    expect(press('Tab').defaultPrevented).toBe(false);
  });

  it('inside a page there is no button to open it and nothing to close', async () => {
    document.body.innerHTML = '<main id="here"></main>';
    const { chat, frame, isShown, get } = await shownChat({ layout: 'inline', target: '#here' } as never);
    expect(chat.parentElement?.id).toBe('here');
    expect(frame.hasAttribute('data-embedded')).toBe(true);
    expect(get('.panel').getAttribute('role')).toBe('region');
    expect(isShown('.shut')).toBe(false);
    expect(chat.isOpen).toBe(true);
  });
});

describe('a chat inside the page', () => {
  const settled = () => new Promise((resolve) => setTimeout(resolve, 60));

  it('stays open whatever is called or changed', async () => {
    const { chat, get } = await shownChat({ layout: 'inline' });
    const heard: string[] = [];
    chat.on('close', () => heard.push('close'));
    chat.close();
    chat.configure({ title: 'Acme' });
    await settled();
    expect([chat.isOpen, get('.panel').hasAttribute('inert'), heard]).toEqual([true, false, []]);
  });

  it('can be used when the layout changes while it stands there closed', async () => {
    const { chat, get } = await shownChat();
    expect(get('.panel').hasAttribute('inert')).toBe(true);
    chat.configure({ layout: 'inline' });
    await wait(() => expect(get('.root').dataset.layout).toBe('inline'));
    await settled();
    expect([chat.isOpen, get('.panel').hasAttribute('inert')]).toEqual([true, false]);
    chat.configure({ layout: 'bubble' });
    await wait(() => expect(get('.root').dataset.layout).toBe('bubble'));
    expect([chat.isOpen, get('.panel').hasAttribute('inert')]).toEqual([false, true]);
  });

  it('can be used when the console was changed since this visitor last saw it', async () => {
    const first = await shownChat({}, { appearance: { layout: 'bubble' } });
    expect(first.chat.isOpen).toBe(false);
    first.chat.destroy();
    const { chat, get } = await shownChat({}, { appearance: { layout: 'page' } });
    await wait(() => expect(get('.root').dataset.layout).toBe('page'));
    expect([chat.isOpen, get('.panel').hasAttribute('inert')]).toEqual([true, false]);
  });
});

describe('writing', () => {
  it('Enter sends, Shift and Enter starts a new line, and half-finished signs are left alone', async () => {
    const { demo, type, press, field, get } = await shownChat({ open: true });
    const send = get<HTMLButtonElement>('.send');
    expect(send.disabled).toBe(true);
    type('Hello');
    expect(send.disabled).toBe(false);
    expect(press('Enter', { shiftKey: true }, field).defaultPrevented).toBe(false);
    expect(press('Enter', { isComposing: true }, field).defaultPrevented).toBe(false);
    expect(demo.asked.filter(isSend)).toHaveLength(0);
    press('Enter', {}, field);
    expect(field.value).toBe('');
    await wait(() => expect(demo.asked.filter(isSend)).toHaveLength(1));
  });

  it('what is too long is not sent, and says by how much', async () => {
    const { type, get, texts } = await shownChat({ open: true }, { limits: { message: 4_000 } });
    type('a'.repeat(3_900));
    expect(texts('.count')).toEqual(['100']);
    type('a'.repeat(4_012));
    expect(get<HTMLButtonElement>('.send').disabled).toBe(true);
    expect(texts('.count')[0]).toContain('12');
  });

  it('takes as long a message as the bot allows', async () => {
    const { type, get, texts, press, field, demo } = await shownChat({ open: true }, { limits: { message: 2_500_000 } });
    const long = 'word '.repeat(20_000).trim();
    type(long);
    expect(get<HTMLButtonElement>('.send').disabled).toBe(false);
    expect(texts('.count')).toEqual(['']);
    press('Enter', {}, field);
    await wait(() => expect(demo.asked.filter(isSend)).toHaveLength(1));
    expect(demo.asked.find(isSend)?.body).toMatchObject({ text: long });
  });

  it('says that the assistant could not read all of it', async () => {
    const { chat, texts, demo, root } = await shownChat({ open: true });
    demo.once(isSend, () => problem(413, 'invalid_request', 'too_large'));
    chat.ask('Hello');
    await wait(() => expect(texts('.trouble')).toEqual(['That is too much for one message. Please send it in parts.']));
    expect(root.querySelector('.trouble button')).toBeNull();
  });

  it('files are checked before they are sent', async () => {
    const { get, texts, press, field, demo, root } = await shownChat({ open: true }, { limits: { files: 5, totalBytes: 30_000_000 } });
    const picker = get<HTMLInputElement>('input[type="file"]');
    const choose = (...files: File[]) => {
      Object.defineProperty(picker, 'files', { value: files, configurable: true });
      picker.dispatchEvent(new Event('change'));
    };
    choose(new File(['x'], 'song.mp3', { type: 'audio/mpeg' }));
    expect(texts('.notice')[0]).not.toBe('');
    const sized = (name: string, type: string, size: number) => Object.defineProperty(new File(['x'], name, { type }), 'size', { value: size });
    choose(sized('large.png', 'image/png', 7_600_000));
    expect(texts('.notice')[0]).toBe('large.png is larger than 7.5 MB');
    choose(sized('a.pdf', 'application/pdf', 19_000_000), sized('b.pdf', 'application/pdf', 19_000_000));
    expect(texts('.chosen span')).toEqual(['a.pdf']);
    expect(texts('.notice')[0]).toBe('Together the files are larger than 30 MB');
    root.querySelector<HTMLElement>('.chosen .icon-button')?.click();
    choose(...Array.from({ length: 6 }, (_, index) => new File(['x'], `${index}.txt`, { type: 'text/plain' })));
    expect(texts('.chosen span')).toHaveLength(5);
    root.querySelector<HTMLElement>('.chosen .icon-button')?.click();
    expect(texts('.chosen span')).toEqual(['1.txt', '2.txt', '3.txt', '4.txt']);
    press('Enter', {}, field);
    await wait(() => expect(texts('.row[data-role="user"] .file')).toHaveLength(4));
    expect((demo.asked.find(isSend)?.body as FormData).getAll('files')).toHaveLength(4);
    expect(texts('.chosen span')).toEqual([]);
  });

  it('text selected on the page goes along as a quote', async () => {
    const { chat, get, texts, type, press, field } = await shownChat({ open: true });
    (chat as unknown as { widget: { composer: { about: (text: string) => void } } }).widget.composer.about('Returns are  free for 30 days');
    expect(texts('.quote > span')).toEqual(['Returns are free for 30 days']);
    type('Also for shoes?');
    press('Enter', {}, field);
    await wait(() => expect(get('.row[data-role="user"] blockquote').textContent).toBe('Returns are free for 30 days'));
    expect(texts('.row[data-role="user"] p')).toEqual(['Also for shoes?']);
  });
});

describe('messages', () => {
  it('nothing in them becomes HTML of the page', async () => {
    const evil = '<img src=x onerror="alert(1)"> [click](javascript:alert(1)) <script>alert(1)</script>';
    const { chat, root, texts } = await shownChat({ open: true }, { answer: () => evil, greeting: evil, starters: [evil] });
    chat.ask(evil);
    await wait(() => expect(texts('.row[data-role="assistant"] .bubble').at(-1)).toContain('alert(1)'));
    await wait(() => expect(root.querySelector('.actions')).not.toBeNull());
    expect(root.querySelectorAll('script, img, [onerror], a[href^="javascript"]')).toHaveLength(0);
  });

  it('a message that did not arrive can be sent again', async () => {
    const { chat, texts, demo, button, root } = await shownChat({ open: true });
    demo.once(isSend, () => problem(403, 'permission', 'bot_disabled'));
    chat.ask('Hello');
    await wait(() => expect(root.querySelector('.trouble')).not.toBeNull());
    expect(chat.client?.getState().items.at(-1)?.state).toBe('failed');
    button('Try again').click();
    await wait(() => expect(texts('.row[data-role="assistant"] .bubble')).toContain('Hello! 👋 What can I do for you?'));
    expect(root.querySelector('.trouble')).toBeNull();
  });

  it('an answer can be rated, and the rating taken back', async () => {
    const { chat, button, demo } = await shownChat({ open: true });
    chat.ask('Hello');
    await wait(() => expect(button('Good answer').getAttribute('aria-pressed')).toBe('false'));
    button('Good answer').click();
    await wait(() => expect(button('Good answer').getAttribute('aria-pressed')).toBe('true'));
    button('Good answer').click();
    await wait(() => expect(button('Good answer').getAttribute('aria-pressed')).toBe('false'));
    await wait(() => expect(demo.asked.filter((asked) => asked.path.endsWith('/rating')).map((asked) => asked.body)).toEqual([{ rating: 'up' }, { rating: null }]));
  });

  it('can be drawn by the page', async () => {
    const drawn: string[] = [];
    const renderMessage = (message: ChatItem) => {
      if (!message.text.includes('plans')) return null;
      drawn.push(message.text);
      const card = document.createElement('div');
      card.className = 'price-card';
      card.textContent = 'Solo $9';
      return card;
    };
    const { chat, root } = await shownChat({ open: true, renderMessage });
    chat.ask('What does it cost?');
    await wait(() => expect(chat.querySelector('.price-card')?.textContent).toBe('Solo $9'));
    const slot = chat.querySelector('.price-card')?.getAttribute('slot');
    expect(root.querySelector(`slot[name="${slot}"]`)?.closest('.bubble')).not.toBeNull();
    chat.client?.startNew();
    await wait(() => expect(chat.querySelector('.price-card')).toBeNull());
    expect(drawn).toHaveLength(1);
  });

  it('a greeting of the page takes the place of the usual one, and leaves with it', async () => {
    const { chat, root, get } = await shownChat({ open: true });
    const panel = get('.panel');
    expect(panel.hasAttribute('data-own-greeting')).toBe(false);
    const own = document.createElement('p');
    own.slot = 'empty';
    own.textContent = 'Welcome to Acme';
    chat.append(own);
    await wait(() => expect(panel.hasAttribute('data-own-greeting')).toBe(true));
    expect(own.assignedSlot?.closest('.hero')).toBe(root.querySelector('.hero'));
    chat.ask('Hello');
    await wait(() => expect(panel.hasAttribute('data-fresh')).toBe(false));
    own.remove();
    await wait(() => expect(panel.hasAttribute('data-own-greeting')).toBe(false));
  });

  it('earlier conversations can be opened again', async () => {
    const { chat, button, texts, root } = await shownChat({ open: true });
    chat.ask('Hello');
    await wait(() => expect(root.querySelector('.actions')).not.toBeNull());
    button('More').click();
    button('New conversation').click();
    await wait(() => expect(texts('.rows > .row')).toHaveLength(0));
    chat.ask('What does it cost?');
    await wait(() => expect(root.querySelector('.actions')).not.toBeNull());
    button('More').click();
    button('Your conversations').click();
    await wait(() => expect(texts('.history li span')).toEqual(['What does it cost?', 'Hello']));
    button(/^Hello/).click();
    await wait(() => expect(texts('.row[data-role="user"] p')).toEqual(['Hello']));
  });
});

describe('when nobody may write', () => {
  it('people are sent to sign in, and get their chat after it', async () => {
    let signedIn = false;
    const demo = watchedDemo({ signIn: 'required' });
    const chat = createChat({ ...demo.server.setup, fetch: demo.fetch, open: true, signInUrl: '/login', getSession: () => (signedIn ? demo.server.openSession({ id: '7', name: 'Wizard' }) : null) });
    const { isShown, get, button, texts } = inside(chat);
    await wait(() => expect(isShown('.gate')).toBe(true));
    expect(button('Sign in').getAttribute('href')).toBe('/login');
    expect(isShown('.starters')).toBe(false);
    signedIn = true;
    await chat.client?.identityChanged();
    await wait(() => expect(isShown('.gate')).toBe(false));
    chat.ask('Hello');
    await wait(() => expect(texts('.row[data-role="assistant"] .bubble')).toContain('Hello! 👋 What can I do for you?'));
    expect(get('.panel').dataset.phase).toBe('ready');
  });

  it('a chat that cannot be reached stays away, and says why in the console', async () => {
    const demo = watchedDemo();
    demo.once(() => true, () => problem(403, 'permission', 'origin_not_allowed'));
    const chat = createChat({ ...demo.server.setup, fetch: demo.fetch });
    await wait(() => expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/^\[wizmoni\] The chat cannot be shown: .+ See https:\/\/github\.com\/ChessWizard\/wizmoni-sdk\//)));
    expect(inside(chat).frame.hidden).toBe(true);
  });

  it('inside a page it shows the problem with a way to try again', async () => {
    const demo = watchedDemo();
    demo.once(() => true, () => problem(403, 'permission', 'origin_not_allowed'));
    demo.once(() => true, () => problem(403, 'permission', 'origin_not_allowed'));
    const chat = createChat({ ...demo.server.setup, fetch: demo.fetch, layout: 'inline' });
    const { isShown, button } = inside(chat);
    await wait(() => expect(isShown('.gate')).toBe(true));
    button('Try again').click();
    await wait(() => expect(isShown('.gate')).toBe(false));
  });
});

describe('the life of the element', () => {
  it('changes its look without starting over', async () => {
    const { chat, frame, texts, get } = await shownChat({ open: true });
    chat.ask('Hello');
    await wait(() => expect(texts('.row')).toHaveLength(3));
    const { client } = chat;
    chat.configure({ preset: 'candy', accent: '#0f766e', title: 'Ask Acme' });
    await wait(() => expect(frame.dataset.preset).toBe('candy'));
    expect(texts('.names h2')).toEqual(['Ask Acme']);
    expect(frame.style.getPropertyValue('--accent')).toBe('var(--wz-accent, #0f766e)');
    expect(chat.client).toBe(client);
    expect(get('.panel').hasAttribute('data-fresh')).toBe(false);
  });

  it('goes on when it is moved, and rests when it is taken away', async () => {
    document.body.innerHTML = '<div id="other"></div>';
    const { chat, demo } = await shownChat({ open: true });
    chat.ask('I need a person');
    await wait(() => expect(chat.client?.getState().conversation?.status).toBe('handoff'));
    const { client } = chat;
    document.querySelector('#other')?.append(chat);
    await wait(() => expect(chat.client).toBe(client));
    demo.server.writeAsTeam('Still here');
    await wait(() => expect(client?.getState().items.at(-1)?.text).toBe('Still here'));
    chat.remove();
    await Promise.resolve();
    demo.server.writeAsTeam('Nobody listens');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(client?.getState().items.at(-1)?.text).toBe('Still here');
    document.body.append(chat);
    await wait(() => expect(client?.getState().items.at(-1)?.text).toBe('Nobody listens'));
  });

  it('another bot is another chat', async () => {
    const { chat } = await shownChat();
    const { client } = chat;
    chat.configure({ name: 'Wizard' });
    expect(chat.client).not.toBe(client);
    expect(chat.client?.options.name).toBe('Wizard');
  });

  it('is gone for good after destroy()', async () => {
    const { chat, root } = await shownChat({ open: true });
    chat.destroy();
    expect(chat.isConnected).toBe(false);
    expect(chat.client).toBeNull();
    expect(root.childElementCount).toBe(0);
  });

  it('takes over what the page wrote into it before the script was there', async () => {
    const demo = watchedDemo();
    defineChat();
    const chat = document.createElement('wizmoni-chat');
    Object.defineProperty(chat, 'options', { value: { ...demo.server.setup, fetch: demo.fetch, title: 'Early' }, configurable: true, enumerable: true, writable: true });
    Object.defineProperty(chat, 'open', { value: true, configurable: true, enumerable: true, writable: true });
    document.body.append(chat);
    const { frame, texts } = inside(chat);
    await wait(() => expect(frame.hasAttribute('data-open')).toBe(true));
    expect(texts('.names h2')).toEqual(['Early']);
    expect(Object.keys(chat)).not.toContain('options');
    chat.close();
    expect(chat.isOpen).toBe(false);
  });

  it('says what is missing', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<wizmoni-chat bot="demo"></wizmoni-chat>';
    vi.advanceTimersByTime(2_100);
    vi.useRealTimers();
    expect(console.warn).toHaveBeenCalledWith('[wizmoni] <wizmoni-chat> needs api-url, bot and publishable-key before it can show a chat.');
    createChat({ ...watchedDemo().server.setup, target: '#nowhere' });
    expect(console.error).toHaveBeenCalledWith('[wizmoni] There is no element for the target "#nowhere".');
  });
});

describe('dragging', () => {
  const point = (type: string, x: number, y: number) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, composed: true, cancelable: true });

  it('keeps the closed chat where people leave it', async () => {
    const { chat, get, launcher } = await shownChat({ draggable: true });
    const opener = get('.opener');
    opener.setPointerCapture = () => undefined;
    opener.getBoundingClientRect = () => ({ left: 940, top: 684, width: 60, height: 60 }) as DOMRect;
    launcher.dispatchEvent(point('pointerdown', 960, 700));
    window.dispatchEvent(point('pointermove', 962, 701));
    expect(get('.root').hasAttribute('data-dragging')).toBe(false);
    window.dispatchEvent(point('pointermove', 500, 380));
    expect(get('.root').dataset.dragging).toBe('dock');
    window.dispatchEvent(point('pointerup', 500, 380));
    launcher.click();
    expect(chat.isOpen).toBe(false);
    const { button } = JSON.parse(kept.local.getItem('wizmoni:demo:spot') as string) as { button: { x: number; y: number } };
    expect(button.x).toBeCloseTo((480 - 12) / (1024 - 60 - 24), 5);
    expect(button.y).toBeCloseTo((364 - 12) / (768 - 60 - 24), 5);
    await new Promise((resolve) => setTimeout(resolve, 5));
    launcher.click();
    expect(chat.isOpen).toBe(true);
  });

  it('does nothing unless it is allowed', async () => {
    const { get, launcher } = await shownChat();
    launcher.dispatchEvent(point('pointerdown', 960, 700));
    window.dispatchEvent(point('pointermove', 500, 380));
    expect(get('.root').hasAttribute('data-dragging')).toBe(false);
    expect(kept.local.getItem('wizmoni:demo:spot')).toBeNull();
  });
});
