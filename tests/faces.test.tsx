// @vitest-environment jsdom
import { runInThisContext } from 'node:vm';
import type { ComponentType } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as cdn from '../src/cdn';
import type { ChatClientOptions } from '../src/chat';
import { FACES } from '../src/features/bots/faces';
import { Chat as Answer } from '../src/features/bots/faces/answer/chat';
import { Chat as Desk } from '../src/features/bots/faces/desk/chat';
import { Chat as Thread } from '../src/features/bots/faces/thread/chat';
import { withoutModules } from '../src/features/bots/lab/page-view';
import type { DemoOptions } from '../src/demo';
import { DemoServer } from '../src/demo';
import { freshPage, wait } from './helpers/page';

const REACT: Record<string, ComponentType<ChatClientOptions>> = { thread: Thread, answer: Answer, desk: Desk };
const faces = FACES.map((face) => ({ ...face, title: face.name.en }));

interface Shown {
  kind: string;
  place: HTMLElement;
  demo: DemoServer;
  leave(): void;
}

const leaving: (() => void)[] = [];

function place(): HTMLElement {
  const element = document.createElement('div');
  document.body.append(element);
  return element;
}

function plain(code: string, options: DemoOptions): Shown {
  const demo = new DemoServer({ thinkMs: 0, wordMs: 0, person: null, ...options });
  const mount = runInThisContext(`((window) => {${withoutModules(code)}\nreturn mountChat;\n})`) as (page: { Wizmoni: typeof cdn }) => (root: HTMLElement, options: ChatClientOptions) => () => void;
  const root = place();
  return { kind: 'JavaScript', place: root, demo, leave: mount({ Wizmoni: cdn })(root, { ...demo.setup, remember: false }) };
}

function react(Chat: ComponentType<ChatClientOptions>, options: DemoOptions): Shown {
  const demo = new DemoServer({ thinkMs: 0, wordMs: 0, person: null, ...options });
  const root = place();
  const tree: Root = createRoot(root);
  tree.render(<Chat {...demo.setup} remember={false} />);
  return { kind: 'React', place: root, demo, leave: () => tree.unmount() };
}

const IDS = /[cmf]_[0-9a-f]{32}/g;

/** What is on the page, without what only one of the two ways to write it leaves behind. */
function drawn(element: Element): string {
  const attributes = [...element.attributes].filter(({ name, value }) => !['value', 'style'].includes(name) && (value || name !== 'class')).map(({ name, value }) => `${name}=${value.trim().replace(IDS, 'ID')}`).sort();
  const inner = [...element.childNodes].map((node) => (node instanceof Element ? drawn(node) : (node.textContent ?? '')));
  return `<${element.localName} ${attributes.join(' ')}>${inner.join('')}</${element.localName}>`;
}

function write({ place: root }: Shown, text: string): void {
  const field = root.querySelector<HTMLInputElement | HTMLTextAreaElement>('.own-chat-field');
  if (!field) throw new Error('There is no field.');
  const { prototype } = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, text);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  setTimeout(() => field.form?.requestSubmit(), 5);
}

beforeEach(() => void freshPage());
afterEach(() => leaving.splice(0).forEach((leave) => leave()));

const both = (id: string, code: string, options: DemoOptions = {}) => {
  const shown = [plain(code, options), react(REACT[id] as ComponentType<ChatClientOptions>, options)];
  leaving.push(...shown.map((one) => () => one.leave()));
  return shown as [Shown, Shown];
};

describe.each(faces)('$title', ({ id, files }) => {
  it('looks the same in JavaScript and in React, from the greeting to the answer of the team', async () => {
    const [first, second] = both(id, files.code);
    const same = () => expect(drawn(second.place)).toBe(drawn(first.place));
    await wait(() => {
      expect(first.place.querySelector('.own-chat-field')).toBeTruthy();
      expect(first.place.textContent).toContain(id === 'answer' ? 'Where is my order?' : 'Wiz');
      same();
    });
    for (const shown of [first, second]) write(shown, 'What does it cost?');
    await wait(() => {
      expect(first.place.textContent).toContain('There are two plans');
      expect(first.place.querySelector('li strong, article strong, strong')?.textContent).toBe('Solo');
      same();
    });
    for (const { demo } of [first, second]) demo.writeAsTeam('This is **Mina**.');
    await wait(() => {
      if (id !== 'answer') expect(first.place.textContent).toContain('This is Mina.');
      same();
    });
  });

  it('says when the chat cannot be reached, and leaves nothing behind', async () => {
    const [first, second] = both(id, files.code, { signIn: 'required' });
    await wait(() => {
      for (const { place: root, kind } of [first, second]) expect(root.textContent, kind).toMatch(/signed in/);
      expect(drawn(second.place)).toBe(drawn(first.place));
    });
    for (const shown of [first, second]) {
      shown.leave();
      expect(shown.place.children, shown.kind).toHaveLength(0);
    }
    leaving.length = 0;
  });
});
