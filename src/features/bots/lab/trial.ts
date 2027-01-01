import { el } from '../../../core/lab/pages';
import type { LabCheck } from '../../../core/lab/run';
import type { Watch } from '../../../core/lab/watch';
import type { Words } from '../../../core/manifest';
import type { DemoOptions } from '../demo/server';
import { DemoServer } from '../demo/server';
import type { WizmoniChatElement } from '../widget/element';
import type { ChatSettings } from '../widget/settings';
import { cdn } from './page-view';
import { labWords } from './words';

const THINK_MS = 650;
const WORD_MS = 30;
const PATIENCE_MS = 6_000;
const LONG_MS = 25_000;
export const NOW_MS = 25;

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Looks again and again until it is there, or says what never came. */
export async function until<T>(what: string, look: () => T | null | undefined | false, patience = PATIENCE_MS): Promise<T> {
  const last = Date.now() + patience;
  for (;;) {
    const found = look();
    if (found) return found;
    if (Date.now() > last) throw new Error(`${what} did not come.`);
    await wait(NOW_MS);
  }
}

export function must(isRight: unknown, what: string): asserts isRight {
  if (!isRight) throw new Error(what);
}

export type Run = LabCheck['run'];
export type Check = (name: Words, about: Words | undefined, run: Run) => LabCheck;

/** Checks that belong together. */
export const inChapter = (chapter: LabCheck['chapter']): Check => (name, about, run) => ({ chapter, name, ...(about ? { about } : {}), run });

/** What stands in the chat right now. */
export function inside(chat: WizmoniChatElement) {
  const root = chat.shadowRoot as ShadowRoot;
  const part = (name: string) => root.querySelector<HTMLElement>(`[part~="${name}"]`);
  const isSeen = (element: Element | null): boolean => {
    for (let at = element; at; at = at.parentElement) if ((at as HTMLElement).hidden || at.hasAttribute('inert')) return false;
    return Boolean(element);
  };
  return {
    root,
    part,
    isSeen,
    frame: root.querySelector('.root') as HTMLElement,
    field: root.querySelector('textarea') as HTMLTextAreaElement,
    words: () => root.querySelector('.root')?.textContent ?? '',
  };
}

/** Whether anything has a size here. In a page that is only taken apart, as in a test, nothing does. */
export const isDrawn = () => document.documentElement.clientWidth > 0;
export const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 480px)').matches;

/** The made-up server, as slow as whoever watches wants to see it. */
export const serverFor = (watch: Watch, options: DemoOptions = {}): DemoServer => new DemoServer({ language: watch.tongue, thinkMs: watch.ms(THINK_MS), wordMs: watch.ms(WORD_MS), person: null, ...options });

export const samples = (watch: Watch) => labWords(watch.tongue).sample;

/** Until when an answer has to be there: one that is written to be read takes longer. */
export const patienceOf = (watch: Watch) => (watch.isOn ? LONG_MS : PATIENCE_MS);

export type Trial = ReturnType<typeof inside> & { watch: Watch; chat: WizmoniChatElement; demo: DemoServer; events: Record<string, unknown[]>; breakLine(isBroken: boolean): void };

export interface TrialOptions {
  /** The made-up server, or how one is to be. */
  demo?: DemoServer | DemoOptions;
  /** How long the end of it is left to be seen. */
  look?: number;
}

/** Puts a chat of its own on the page, and takes it away again. */
export async function withChat<T>(watch: Watch, settings: Partial<ChatSettings>, work: (trial: Trial) => Promise<T>, { demo: options, look = 0.7 }: TrialOptions = {}): Promise<T> {
  const demo = options instanceof DemoServer ? options : serverFor(watch, options);
  const { layout, mode } = settings;
  const isEmbedded = layout === 'inline' || layout === 'page';
  const own = el('div');
  const place = watch.stage(layout === 'page' ? 'all' : layout === 'inline' ? 'inside' : 'over', mode === 'dark' ? 'dark' : 'light') ?? own;
  if (place === own) document.body.append(own);
  let isBroken = false;
  const fetch: ChatSettings['fetch'] = (input, init) => (isBroken ? Promise.reject(new TypeError('Failed to fetch')) : demo.fetch(input, init));
  const chat = cdn().createChat({ ...demo.setup, fetch, remember: false, locale: watch.tongue, ...settings, target: isEmbedded ? place : document.body });
  const events: Record<string, unknown[]> = {};
  for (const name of ['ready', 'open', 'close', 'message', 'conversation', 'move', 'problem'] as const) chat.on(name, (detail: unknown) => void (events[name] ??= []).push(detail));
  try {
    const seen = inside(chat);
    await until('The chat', () => !seen.frame.hidden && chat.client?.getState().config);
    if (settings.open && !chat.isOpen) chat.open();
    const result = await work({ ...seen, watch, chat, demo, events, breakLine: (broken) => void (isBroken = broken) });
    await watch.look(look);
    return result;
  } finally {
    chat.destroy();
    own.remove();
  }
}

export const saidBy = (chat: WizmoniChatElement, role: string) => chat.client?.getState().items.filter((item) => item.role === role && item.event !== 'greeting' && item.state === 'done') ?? [];

/** Sends a question: at once, or written into the field for whoever watches. */
export async function ask({ watch, chat, field, part, isSeen }: Trial, text: string): Promise<void> {
  const button = part('send') as HTMLButtonElement | null;
  if (!watch.isOn || !button || !isSeen(field)) return chat.ask(text);
  await watch.write(field, text);
  await watch.press(button);
  button.click();
}

export async function talk(trial: Trial, text = samples(trial.watch).whatsapp): Promise<string> {
  const { chat } = trial;
  const before = saidBy(chat, 'assistant').length;
  await ask(trial, text);
  const answer = await until('The answer', () => saidBy(chat, 'assistant')[before], patienceOf(trial.watch));
  return answer.text;
}
