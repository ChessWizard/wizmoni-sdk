import { vi } from 'vitest';
import type { ChatLook, ChatSettings, WizmoniChatElement } from '../../src/chat';
import { createChat } from '../../src/chat';
import type { DemoOptions } from '../../src/demo';
import { memoryStorage, watchedDemo } from './demo';

export const wait = (check: () => void | Promise<void>) => vi.waitFor(check, { timeout: 3_000, interval: 5 });

/** An empty page with its own storage, as a browser has it in a new window. */
export function freshPage(): { local: Storage; session: Storage } {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  document.documentElement.className = '';
  const local = memoryStorage();
  const session = memoryStorage();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', session);
  return { local, session };
}

export function inside(chat: Element) {
  const root = chat.shadowRoot as ShadowRoot;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector);
  const get = <T extends HTMLElement>(selector: string) => {
    const found = find<T>(selector);
    if (!found) throw new Error(`There is no ${selector} in the chat.`);
    return found;
  };
  const isSeen = (element: Element | null): boolean => {
    for (let at: Element | null = element; at; at = at.parentElement) if ((at as HTMLElement).hidden || at.hasAttribute('inert')) return false;
    return Boolean(element);
  };
  return {
    root,
    find,
    get,
    isSeen,
    isShown: (selector: string) => isSeen(find(selector)),
    frame: get('.root'),
    launcher: get<HTMLButtonElement>('.launcher'),
    field: get<HTMLTextAreaElement>('textarea'),
    texts: (selector: string) => [...root.querySelectorAll(selector)].map((element) => (element.textContent ?? '').trim()),
    button: (name: string | RegExp) => {
      const named = [...root.querySelectorAll<HTMLElement>('button, a')].filter(isSeen).find((element) => {
        const label = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim();
        return typeof name === 'string' ? label === name : name.test(label);
      });
      if (!named) throw new Error(`There is no button ${String(name)}.`);
      return named;
    },
    press: (key: string, more: KeyboardEventInit = {}, on: Element | null = root.activeElement) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...more });
      (on ?? get('.panel')).dispatchEvent(event);
      return event;
    },
    type: (text: string) => {
      const field = get<HTMLTextAreaElement>('textarea');
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    },
  };
}

/** A chat on the page that talks with a demo server, once it is there to be used. */
export async function shownChat(look: ChatLook & Partial<ChatSettings> = {}, options: DemoOptions = {}) {
  const demo = watchedDemo(options);
  const chat: WizmoniChatElement = createChat({ ...demo.server.setup, fetch: demo.fetch, ...look });
  const seen = inside(chat);
  await wait(() => {
    if (seen.frame.hidden) throw new Error('The chat did not appear.');
  });
  return { ...seen, chat, demo };
}
