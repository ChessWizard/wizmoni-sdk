// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { StrictMode, useState } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatItem, WizmoniChatElement } from '../src/chat';
import type { ChatClient } from '../src/chat';
import type { UseChat } from '../src/react';
import { MessageText, WizmoniChat, useChat } from '../src/react';
import { watchedDemo } from './helpers/demo';
import { freshPage, inside, wait } from './helpers/page';

let root: Root | null = null;

beforeEach(() => {
  freshPage();
  document.body.innerHTML = '<div id="app"></div>';
  vi.spyOn(console, 'error');
});

afterEach(async () => {
  root?.unmount();
  root = null;
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(console.error).not.toHaveBeenCalled();
});

const app = () => document.querySelector('#app') as HTMLElement;
const element = () => document.querySelector('wizmoni-chat') as WizmoniChatElement;

function show(node: ReactNode): void {
  root ??= createRoot(app());
  root.render(<StrictMode>{node}</StrictMode>);
}

async function shown(): Promise<ReturnType<typeof inside>> {
  await wait(() => expect(element()?.shadowRoot?.querySelector<HTMLElement>('.root')?.hidden).toBe(false));
  return inside(element());
}

describe('<WizmoniChat>', () => {
  it('shows one chat, also where React runs everything twice', async () => {
    const demo = watchedDemo();
    const ready = vi.fn();
    show(<WizmoniChat {...demo.server.setup} fetch={demo.fetch} title="Ask Acme" className="help" onReady={ready} />);
    const chat = await shown();
    expect(document.querySelectorAll('wizmoni-chat')).toHaveLength(1);
    expect(element().className).toBe('help');
    expect(chat.texts('.names h2')).toEqual(['Ask Acme']);
    await wait(() => expect(ready).toHaveBeenCalledOnce());
    expect(demo.paths()).toEqual(['GET /demo/config']);
  });

  it('goes on with the same conversation while its props change', async () => {
    const demo = watchedDemo();
    const heard: string[] = [];
    const chat = (accent: string) => <WizmoniChat {...demo.server.setup} fetch={(...asked) => demo.fetch(...asked)} getSession={undefined} theme={{ accent }} onMessage={(message) => heard.push(`${accent}: ${message.text}`)} />;
    show(chat('#0f766e'));
    const { frame } = await shown();
    const { client } = element();
    show(chat('#7c3aed'));
    await wait(() => expect(frame.style.getPropertyValue('--accent')).toBe('var(--wz-accent, #7c3aed)'));
    expect(element().client).toBe(client);
    element().ask('Hello');
    await wait(() => expect(heard).toEqual(['#7c3aed: Hello! 👋 What can I do for you?']));
  });

  it('tells where people and the page move it', async () => {
    const demo = watchedDemo();
    const moves: unknown[] = [];
    show(<WizmoniChat {...demo.server.setup} fetch={demo.fetch} position="10% 20%" draggable onMove={(move) => moves.push(move)} />);
    const { get } = await shown();
    expect(get('.dock').dataset.side).toBe('left');
    element().moveTo('90% 50%');
    expect(get('.dock').dataset.side).toBe('right');
    expect(moves).toEqual([{ part: 'button', position: '90% 50%' }]);
  });

  it('opens and closes with its prop, and tells when people do it', async () => {
    const demo = watchedDemo();
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Help'}</button>
          <WizmoniChat {...demo.server.setup} fetch={demo.fetch} open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} />
        </>
      );
    }
    show(<Page />);
    const { launcher } = await shown();
    const button = document.querySelector('button') as HTMLButtonElement;
    button.click();
    await wait(() => expect(element().isOpen).toBe(true));
    expect(button.textContent).toBe('Hide');
    launcher.click();
    await wait(() => expect(button.textContent).toBe('Help'));
    expect(element().isOpen).toBe(false);
    launcher.click();
    await wait(() => expect(button.textContent).toBe('Hide'));
  });

  it('never undoes what somebody does in the moment its prop changes', async () => {
    const demo = watchedDemo();
    function Page() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button>{open ? 'Hide' : 'Help'}</button>
          <WizmoniChat {...demo.server.setup} fetch={demo.fetch} open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} />
        </>
      );
    }
    show(<Page />);
    const { launcher } = await shown();
    const button = document.querySelector('button') as HTMLButtonElement;
    await wait(() => expect(element().isOpen).toBe(true));
    let hasOpened = false;
    const watch = new MutationObserver(() => {
      if (hasOpened || button.textContent !== 'Help') return;
      hasOpened = true;
      launcher.click();
    });
    watch.observe(button, { childList: true, characterData: true, subtree: true });
    element().close();
    await wait(() => expect(hasOpened).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 60));
    watch.disconnect();
    expect(element().isOpen).toBe(true);
    expect(button.textContent).toBe('Hide');
  });

  it('messages and parts of the chat can be React elements', async () => {
    const demo = watchedDemo();
    function Card({ message }: { message: ChatItem }) {
      const [count, setCount] = useState(0);
      return <button className="card" onClick={() => setCount(count + 1)}>{`${message.role} ${count}`}</button>;
    }
    show(
      <WizmoniChat {...demo.server.setup} fetch={demo.fetch} open renderMessage={(message) => (message.text.includes('plans') ? <Card message={message} /> : null)}>
        <p slot="footer">Acme Inc.</p>
      </WizmoniChat>,
    );
    const { root: tree, texts } = await shown();
    expect(tree.querySelector<HTMLSlotElement>('slot[name="footer"]')?.assignedElements().map((part) => part.textContent)).toEqual(['Acme Inc.']);
    element().ask('What does it cost?');
    await wait(() => expect(document.querySelector('.card')?.textContent).toBe('assistant 0'));
    document.querySelector<HTMLElement>('.card')?.click();
    await wait(() => expect(document.querySelector('.card')?.textContent).toBe('assistant 1'));
    element().ask('Hello');
    await wait(() => expect(texts('.row[data-role="assistant"] .bubble')).toContain('Hello! 👋 What can I do for you?'));
    expect(document.querySelectorAll('.card')).toHaveLength(1);
  });

  it('gives its element to a ref and cleans up when it goes', async () => {
    const demo = watchedDemo();
    let given: WizmoniChatElement | null = null;
    show(<WizmoniChat {...demo.server.setup} fetch={demo.fetch} ref={(chat) => void (given = chat ?? given)} />);
    await shown();
    expect(given).toBe(element());
    const gone = element();
    show(null);
    await wait(() => expect(gone.client).toBeNull());
    expect(document.querySelector('wizmoni-chat')).toBeNull();
  });

  it('is an empty element on a server, which React takes over in the browser', async () => {
    const demo = watchedDemo();
    const page = (
      <WizmoniChat {...demo.server.setup} fetch={demo.fetch} className="help" style={{ zIndex: 5 }}>
        <p slot="footer">Acme Inc.</p>
      </WizmoniChat>
    );
    const html = renderToString(page);
    expect(html).toBe('<wizmoni-chat class="help" style="z-index:5"></wizmoni-chat>');
    app().innerHTML = html;
    const before = element();
    root = hydrateRoot(app(), page);
    await shown();
    expect(element()).toBe(before);
    expect(before.textContent).toBe('Acme Inc.');
  });

  it('the plain tag works in JSX as well', async () => {
    const demo = watchedDemo();
    show(<wizmoni-chat api-url={demo.server.setup.apiUrl} bot="demo" publishable-key="wzpk_demo" options={{ fetch: demo.fetch }} preset="candy" theme-radius="4px" open />);
    const { frame } = await shown();
    expect(frame.dataset.preset).toBe('candy');
    expect(frame.style.getPropertyValue('--radius')).toBe('var(--wz-radius, 4px)');
    expect(element().isOpen).toBe(true);
    expect(typeof element().open).toBe('function');
  });
});

describe('useChat()', () => {
  const last = (chat: UseChat | null) => chat?.items.at(-1);

  it('gives the state of a chat to draw yourself', async () => {
    const demo = watchedDemo();
    let chat = null as UseChat | null;
    function Own() {
      chat = useChat({ ...demo.server.setup, fetch: demo.fetch });
      return <ul>{chat.items.map((item) => <li key={item.key}>{item.text}</li>)}</ul>;
    }
    show(<Own />);
    await wait(() => expect(chat?.phase).toBe('ready'));
    const { client } = chat as UseChat;
    void client.send('Hello');
    await wait(() => expect(last(chat)).toMatchObject({ role: 'assistant', state: 'done', text: 'Hello! 👋 What can I do for you?' }));
    expect([...document.querySelectorAll('li')].map((line) => line.textContent)).toEqual(['Hi! I am Wiz. Ask me about orders, returns or prices.', 'Hello', 'Hello! 👋 What can I do for you?']);
    expect(chat?.client).toBe(client);
    expect(chat?.unread).toBe(0);
  });

  it('another bot or key is another chat; the same settings are not', async () => {
    const one = watchedDemo();
    const seen = new Set<ChatClient>();
    function Own({ name }: { name: string }) {
      const { client, phase } = useChat({ ...one.server.setup, fetch: (...asked) => one.fetch(...asked), name });
      seen.add(client);
      return <i>{`${client.options.name} ${phase}`}</i>;
    }
    show(<Own name="Wizard" />);
    await wait(() => expect(document.querySelector('i')?.textContent).toBe('Wizard ready'));
    const before = seen.size;
    show(<Own name="Wizard" />);
    await wait(() => expect(document.querySelector('i')?.textContent).toBe('Wizard ready'));
    expect(seen.size).toBe(before);
    show(<Own name="Grace" />);
    await wait(() => expect(document.querySelector('i')?.textContent).toBe('Grace ready'));
    expect(seen.size).toBeGreaterThan(before);
  });

  it('only watches a client that something else is using', async () => {
    const demo = watchedDemo();
    const client = demo.client();
    function Count() {
      return <b>{useChat(client).items.length}</b>;
    }
    show(
      <>
        <Count />
        <WizmoniChat client={client} />
      </>,
    );
    await shown();
    expect(demo.paths()).toEqual(['GET /demo/config']);
    element().ask('Hello');
    await wait(() => expect(document.querySelector('b')?.textContent).toBe('3'));
    expect(element().client).toBe(client);
  });

  it('counts what arrives while the chat is not on screen', async () => {
    const demo = watchedDemo();
    let chat = null as UseChat | null;
    function Own({ visible }: { visible: boolean }) {
      chat = useChat({ ...demo.server.setup, fetch: demo.fetch }, { visible });
      return null;
    }
    show(<Own visible={false} />);
    await wait(() => expect(chat?.config?.bot.name).toBe('Wiz'));
    expect(chat?.phase).toBe('idle');
    void chat?.client.send('I need a person');
    await wait(() => expect(chat?.conversation?.status).toBe('handoff'));
    demo.server.writeAsTeam('Hello from the team');
    await wait(() => expect(last(chat)?.text).toBe('Hello from the team'));
    expect(chat?.unread).toBeGreaterThan(0);
    show(<Own visible />);
    await wait(() => expect(chat?.unread).toBe(0));
  });

  it('starts empty on a server', () => {
    const demo = watchedDemo();
    function Own() {
      const { phase, items } = useChat({ ...demo.server.setup, fetch: demo.fetch });
      return <p>{`${phase} ${items.length}`}</p>;
    }
    expect(renderToString(<Own />)).toBe('<p>idle 0</p>');
    expect(demo.asked).toHaveLength(0);
  });
});

describe('<MessageText>', () => {
  it('turns the Markdown of a message into elements, also while it is being written', async () => {
    show(<MessageText text="Open **My ord" writing className="answer" />);
    await wait(() => expect(app().innerHTML).toBe('<div class="answer"><p>Open <strong>My ord</strong></p></div>'));
    const place = app().firstElementChild;
    show(<MessageText text={'Open **My orders**.\n\n<b>1</b>'} className="answer" />);
    await wait(() => expect(app().innerHTML).toBe('<div class="answer"><p>Open <strong>My orders</strong>.</p><p>&lt;b&gt;1&lt;/b&gt;</p></div>'));
    expect(app().firstElementChild).toBe(place);
  });

  it('is empty on a server', () => {
    expect(renderToString(<MessageText text="Hello" id="answer" />)).toBe('<div id="answer"></div>');
  });
});
