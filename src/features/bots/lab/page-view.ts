import type { ProblemCode } from '../../../core/api/types';
import type { Fetch } from '../../../core/http';
import { MadeUpPage, el } from '../../../core/lab/pages';
import type { Showing } from '../../../core/lab/protocol';
import type { Room } from '../../../core/lab/run';
import { plain } from '../../../core/lab/run';
import type * as Cdn from '../../../cdn';
import type { SessionAnswer } from '../chat/passes';
import type { DemoServer } from '../demo/server';
import type { WizmoniChatElement } from '../widget/element';
import type { ChatSettings } from '../widget/settings';
import { nextFrame } from '../widget/view/dom';
import { invitedMark } from '../widget/view/launcher';
import type { LabWords } from './words';

const EVENTS = ['ready', 'open', 'close', 'message', 'conversation', 'move', 'problem'] as const;
const ANYWHERE = { pages: [] };
const STATUS: Partial<Record<ProblemCode, number>> = { daily_limit: 429, rate_limited: 429, session_expired: 401, sign_in_required: 403, bot_paused: 409, too_large: 413, answer_failed: 502, unavailable: 503 };

/** What the script of this version left on the page. */
export function cdn(): typeof Cdn {
  const { Wizmoni } = window as { Wizmoni?: typeof Cdn };
  if (!Wizmoni?.createChat) throw new Error('The script of this version did not load.');
  return Wizmoni;
}

/** Runs code in the page the way a script tag would, and gives what it is worth. */
export function valueOf(code: string): unknown {
  const holder = window as { wizmoniValue?: unknown };
  delete holder.wizmoniValue;
  const script = el('script');
  script.textContent = `window.wizmoniValue = (${code.trim().replace(/;$/, '')}\n);`;
  document.head.append(script);
  script.remove();
  const { wizmoniValue: value } = holder;
  delete holder.wizmoniValue;
  if (value === undefined) throw new Error('This code could not be read.');
  return value;
}

/** Code written for a bundler, as a page without modules runs it. */
export const withoutModules = (code: string) =>
  code.replace(/^import\s*\{([^}]*)\}\s*from\s*['"]@wizmoni\/sdk\/chat['"];?\s*$/gm, (_, names: string) => `const {${names.replace(/\s+as\s+/g, ': ')}} = window.Wizmoni;`).replace(/^export\s+(?=(?:async\s+)?function|const|class)/gm, '');

function elementsOf(html: string, slot: string): Element[] {
  return [...new DOMParser().parseFromString(html, 'text/html').body.children].map((element) => {
    element.slot = slot;
    return document.importNode(element, true);
  });
}

/** The CSS as it is on a device set to light or dark, whatever this one is set to. */
export const onDevice = (css: string, mode: 'light' | 'dark') => css.replace(/\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)/g, (_, asked: string) => (asked === mode ? '(min-width: 0px)' : '(min-width: 99999px)'));

type Mount = (root: HTMLElement, options: object) => (() => void) | undefined;

/** The made-up page with the chat on it, or with a design of your own. */
export class PageView {
  private readonly page = new MadeUpPage();
  private chat: WizmoniChatElement | null = null;
  private made = '';
  private shown: Showing | null = null;
  private unmount: (() => void) | undefined;
  private watched: object | null = null;
  private forget: (() => void) | undefined;
  private person: Showing['person'] = null;
  private pass: SessionAnswer | null = null;
  private isAway = false;
  private refusal: ProblemCode | null = null;
  private readonly css = el('style');

  constructor(
    private readonly room: Room,
    private readonly demo: DemoServer,
    private readonly words: LabWords,
  ) {
    document.head.append(this.css);
  }

  show(showing: Showing): void {
    const before = this.shown;
    const isElse = !before || JSON.stringify(before.person ?? null) !== JSON.stringify(showing.person ?? null);
    this.shown = showing;
    if (isElse) this.become();
    if (showing.part === 'own') return this.showOwn(showing);
    this.draw();
    const { live, settings } = showing;
    const identity = JSON.stringify([live, showing.person, settings.locale, settings.remember, settings.resumeHours, settings.page, settings.name]);
    if (!this.chat || identity !== this.made) {
      this.made = identity;
      this.mount();
    } else {
      this.dress(this.chat);
      if (settings.teaser && settings.teaser !== before?.settings.teaser) this.invite(this.chat);
    }
  }

  act(act: string, text = ''): void {
    if (act === 'reload') return this.mount();
    if (act === 'visitor') {
      this.room.forget();
      this.become();
      this.draw();
      return this.mount();
    }
    if (act === 'away' || act === 'back') {
      this.isAway = act === 'away';
      if (act === 'back') window.dispatchEvent(new Event('online'));
      return;
    }
    if (act === 'refuse') return void (this.refusal = text as ProblemCode);
    if (act === 'team') return this.demo.writeAsTeam(text || this.words.sample.ticket);
    if (act === 'sign') return this.sign();
    const { chat } = this;
    if (!chat) return;
    if (act === 'open') chat.open();
    else if (act === 'close') chat.close();
    else if (act === 'toggle') chat.toggle();
    else if (act === 'ask') chat.ask(text);
    else if (act === 'new') chat.client?.startNew();
    else if (act === 'person') void chat.client?.askForPerson();
    else if (act === 'finish') void chat.client?.finish();
    else if (act === 'scene') this.scene(chat, text);
  }

  /** A server opened a session: the page now has somebody signed in. */
  signIn(pass: SessionAnswer, person: { id: string; name: string }): void {
    this.pass = pass;
    this.person = person;
    this.draw();
    if (!this.chat) return;
    void this.chat.client?.identityChanged();
    this.chat.open();
  }

  signOut(): void {
    this.pass = null;
    this.person = null;
    this.draw();
    void this.chat?.client?.identityChanged();
  }

  end(): void {
    this.leave();
    this.page.end();
    this.css.remove();
  }

  /** Signs in whoever the page is shown with. Nobody else is known to it. */
  private become(): void {
    const { person = null, live } = this.shown ?? {};
    this.person = person;
    this.pass = person && !live ? this.demo.openSession(person) : null;
  }

  private scene(chat: WizmoniChatElement, name: string): void {
    if (name === 'closed') return chat.close();
    chat.open();
    if (name === 'start') chat.client?.startNew();
    if (name === 'talk') chat.ask(this.words.sample.whatsapp);
    if (name === 'team') chat.ask(this.words.sample.person);
  }

  private sign(): void {
    if (this.person) return this.signOut();
    const person = this.shown?.person ?? { id: 'user-42', name: 'Wizard' };
    this.signIn(this.demo.openSession(person), person);
  }

  private draw(): void {
    const { shown } = this;
    if (!shown) return;
    const isOwn = shown.part === 'own';
    const layout = isOwn ? (shown.settings.place === 'page' ? 'page' : 'inline') : (shown.settings.layout ?? this.demo.config.appearance.layout);
    this.page.place.classList.toggle('own', isOwn);
    this.page.draw({ ...shown, person: this.person }, layout === 'page' ? 'all' : layout === 'inline' ? 'inside' : 'over', shown.part === 'sessions' ? () => this.sign() : undefined);
  }

  private leave(): void {
    this.forget?.();
    this.forget = undefined;
    this.watched = null;
    this.chat?.destroy();
    this.chat = null;
    this.unmount?.();
    this.unmount = undefined;
  }

  private connection(): Pick<ChatSettings, 'apiUrl' | 'bot' | 'publishableKey' | 'fetch' | 'getSession'> {
    const live = this.shown?.live;
    const send = this.room.told(live ? this.room.relay : this.demo.fetch);
    const fetch: Fetch = (input, init) => {
      if (this.isAway) return Promise.reject(new TypeError('Failed to fetch'));
      const code = init.method === 'POST' && /\/messages$/.test(new URL(input).pathname) ? this.refusal : null;
      if (!code) return send(input, init);
      this.refusal = null;
      return Promise.resolve(new Response(JSON.stringify({ error: { type: 'conflict', code, message: `The simulator refused this with ${code}.`, requestId: 'req_lab' } }), { status: STATUS[code] ?? 400, headers: { 'content-type': 'application/json' } }));
    };
    const { apiUrl, bot, publishableKey } = live ?? this.demo.setup;
    if (live?.token) this.pass = { token: live.token, ...(live.expiresAt ? { expiresAt: live.expiresAt } : {}) };
    return { apiUrl, bot, publishableKey, fetch, ...(this.shown?.part === 'sessions' || this.pass ? { getSession: () => this.pass } : {}) };
  }

  private mount(): void {
    this.leave();
    if (!this.shown) return;
    if (this.shown.part === 'own') return this.showOwn(this.shown);
    const { createChat } = cdn();
    const layout = (this.shown.settings.layout ?? this.demo.config.appearance.layout) as string;
    const chat = createChat({ ...this.connection(), layout: layout as ChatSettings['layout'], target: this.targetFor(layout), ...ANYWHERE });
    for (const name of EVENTS) {
      chat.on(name, (detail: unknown) => {
        this.room.say({ type: 'event', name, detail: plain(detail) ?? null });
        this.tell();
      });
    }
    this.chat = chat;
    this.dress(chat);
  }

  private targetFor(layout: string): HTMLElement {
    return layout === 'inline' || layout === 'page' ? this.page.place : document.body;
  }

  private dress(chat: WizmoniChatElement): void {
    const { slots, renderMessage, ...settings } = (this.shown as Showing).settings as Record<string, unknown> & { slots?: Record<string, string>; renderMessage?: string };
    const target = this.targetFor((settings.layout ?? this.demo.config.appearance.layout) as string);
    if (chat.parentElement !== target) target.append(chat);
    const render = typeof renderMessage === 'string' && renderMessage.trim() ? { renderMessage: valueOf(renderMessage) as ChatSettings['renderMessage'] } : {};
    const { apiUrl, bot, publishableKey, fetch, getSession } = chat.options;
    chat.options = { apiUrl, bot, publishableKey, fetch, getSession, ...(settings as Partial<ChatSettings>), ...render, ...ANYWHERE };
    chat.replaceChildren(...Object.entries(slots ?? {}).flatMap(([slot, html]) => (html.trim() ? elementsOf(html, slot) : [])));
    const { client } = chat;
    if (client && client !== this.watched) {
      this.forget?.();
      this.watched = client;
      this.forget = client.subscribe(() => this.tell());
    }
    this.tell();
    nextFrame(() => this.tell());
  }

  /** Whoever writes an invitation sees it at once, as somebody new on the page. */
  private invite(chat: WizmoniChatElement): void {
    const { client, isOpen } = chat;
    if (!client || isOpen || chat.shadowRoot?.querySelector('[part="teaser"]:not([hidden])')) return;
    window.sessionStorage.removeItem(invitedMark(client.options.bot));
    client.startNew();
    this.mount();
    this.chat?.configure({ teaserAfterMs: 0 });
  }

  private tell(): void {
    const { chat } = this;
    const state = chat?.client?.getState();
    if (!chat || !state) return;
    this.room.say({ type: 'state', state: { isOpen: chat.isOpen, phase: state.phase, activity: state.activity, unread: state.unread, messages: state.items.length, status: state.conversation?.status ?? null, signedIn: state.signedIn, problem: state.problem?.code ?? null } });
  }

  private showOwn(showing: Showing): void {
    this.leave();
    this.draw();
    const { script = '', css = '' } = showing.settings as { script?: string; css?: string };
    this.css.textContent = onDevice(css, showing.page.mode);
    this.page.place.replaceChildren();
    if (!script.trim()) return;
    const mount = valueOf(`(() => {\n${withoutModules(script)}\nreturn mountChat;\n})()`) as Mount;
    const root = el('div');
    this.page.place.append(root);
    this.unmount = mount(root, this.connection()) ?? undefined;
    this.room.say({ type: 'state', state: { phase: 'ready' } });
  }
}
