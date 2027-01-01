import type { ChatItem, ChatProblem, ChatState } from '../../chat/state';
import type { Words } from '../texts';
import { arrange, h, icon, iconButton, nextFrame, put, putText, reducedMotion } from './dom';
import type { Face } from './face';
import { fileList } from './files';
import { MarkdownView, copyText, writePlain } from './markdown';
import type { Scene } from './scene';
import { isFresh } from './scene';

const PAUSE_MS = 20 * 60_000;
const EVENTS = { handoff: 'handoff', reopened: 'reopened', closed: 'closed' } as const;

export function timeOf(iso: string, locale: string, now = new Date()): string {
  const at = new Date(iso);
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(at);
  if (days === 0) return clock;
  const day = days === 1 ? new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-1, 'day') : new Intl.DateTimeFormat(locale, days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short', ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).format(at);
  return `${day}, ${clock}`;
}

export function inWords(seconds: number, locale: string): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
  if (seconds < 90) return format.format(Math.max(1, Math.ceil(seconds)), 'second');
  return seconds < 5_400 ? format.format(Math.ceil(seconds / 60), 'minute') : format.format(Math.ceil(seconds / 3_600), 'hour');
}

/** What went wrong, for the person in front of the chat. What the owner of the site has to do about it is in the console of the browser. */
export function troubleOf(problem: ChatProblem, words: Words): string {
  switch (problem.code) {
    case 'offline':
      return words.say('offline');
    case 'rate_limited':
    case 'daily_limit':
      return words.say('slowDown', { when: inWords(problem.retryAfter ?? 60, words.locale) });
    case 'assistant_not_ready':
    case 'bot_paused':
    case 'channel_not_ready':
      return words.say('notReady');
    case 'answer_failed':
    case 'conversation_busy':
      return words.say('noAnswer');
    case 'invalid_file':
      return words.say('unreadable');
    case 'too_large':
      return words.say('tooMuch');
    case 'sign_in_required':
      return words.say('signInHint');
    default:
      return words.say('unreachable');
  }
}

/** How much of a way is done after some time, quick at first and gentle at the end, whatever the number of pictures per second. */
const partOf = (passedMs: number, paceMs: number) => 1 - Math.exp(-passedMs / paceMs);

interface Place {
  /** The first of several messages from the same side. */
  first: boolean;
  last: boolean;
  /** The latest answer of the conversation. */
  newest: boolean;
}

class MessageRow {
  readonly element = h('div', { class: 'row', part: 'row' });
  readonly bubble = h('div', { class: 'bubble' });
  private readonly markdown: MarkdownView;
  private item: ChatItem | null = null;
  private place: Place | null = null;
  private locale = '';
  private letters = 0;
  private own: HTMLElement | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly live: boolean,
  ) {
    this.markdown = new MarkdownView(undefined, () => ({ copy: scene.words.say('copy'), copied: scene.words.say('copied') }));
  }

  get isWriting(): boolean {
    return Boolean(this.item && (this.item.state === 'writing' || this.letters < this.item.text.length));
  }

  update(item: ChatItem, place: Place): void {
    const { words } = this.scene;
    const same = this.place && this.place.first === place.first && this.place.last === place.last && this.place.newest === place.newest;
    if (item === this.item && same && this.locale === words.locale) return;
    const before = this.item;
    this.item = item;
    this.place = place;
    this.locale = words.locale;
    if (item.role === 'user' || (!before && !(this.live && item.role === 'assistant')) || !item.text.startsWith(before?.text.slice(0, this.letters) ?? '')) this.letters = item.text.length;
    for (const [name, value] of Object.entries({ role: item.role, state: item.state, first: place.first, last: place.last, newest: place.newest })) put(this.element, `data-${name}`, value);
    this.write();
    this.dress();
  }

  /** Shows a few more letters of an answer that is arriving; false when all of them are there. */
  step(passedMs: number): boolean {
    const { item } = this;
    if (!item || this.letters >= item.text.length) return false;
    const left = item.text.length - this.letters;
    this.letters = Math.min(item.text.length, this.letters + Math.max(2, Math.ceil(left * partOf(passedMs, 120))));
    if (/[\uD800-\uDBFF]/.test(item.text[this.letters - 1] ?? '')) this.letters += 1;
    this.write();
    if (this.letters >= item.text.length) this.dress();
    return this.letters < item.text.length;
  }

  remove(): void {
    this.own?.remove();
    this.element.remove();
  }

  private write(): void {
    const item = this.item as ChatItem;
    if (item.role !== 'user') return this.markdown.write(item.text.slice(0, this.letters), this.isWriting);
    const quoted = /^(?:> ?[^\n]*\n)+/.exec(item.text)?.[0] ?? '';
    const said = h('p');
    writePlain(item.text.slice(quoted.length).trim(), said);
    this.bubble.replaceChildren(...(quoted ? [h('blockquote', {}, quoted.replace(/^> ?/gm, '').trim())] : []), said);
  }

  private dress(): void {
    const { scene, item, place } = this as unknown as { scene: Scene; item: ChatItem; place: Place };
    const { words, look, client } = scene;
    const team = item.role === 'agent';
    const mine = item.role === 'user';
    this.bubble.setAttribute('part', `message ${mine ? 'user-message' : team ? 'team-message' : 'bot-message'}`);
    if (!mine) this.bubble.replaceChildren(this.ownDrawing(item) ?? this.markdown.element);
    const parts: (HTMLElement | false)[] = [
      team && place.first && h('span', { class: 'who', part: 'author' }, h('b', { class: 'initial', 'aria-hidden': 'true' }, [...item.author][0]?.toUpperCase() ?? '•'), h('span', {}, item.author || words.say('team')), h('small', {}, words.say('team'))),
      item.files.length > 0 && fileList(item.files, scene.shelf, words.locale),
      Boolean(item.text) && this.bubble,
      item.state === 'failed' && item.problem !== null && this.trouble(item, item.problem),
      item.role === 'assistant' && !item.event && !this.isWriting && this.actions(item, Boolean(client.getState().config?.features.rating), look.preset),
    ];
    this.element.replaceChildren(...parts.filter((part): part is HTMLElement => part !== false));
  }

  private ownDrawing(item: ChatItem): HTMLElement | null {
    const { renderMessage } = this.scene.look;
    if (!renderMessage || item.state !== 'done') return null;
    const drawn = renderMessage(item);
    if (drawn === this.own && drawn) return h('slot', { name: drawn.slot });
    this.own?.remove();
    this.own = drawn ?? null;
    if (!drawn) return null;
    drawn.slot = `message-${item.key}`;
    this.scene.host.append(drawn);
    return h('slot', { name: drawn.slot });
  }

  private trouble(item: ChatItem, problem: ChatProblem): HTMLElement {
    const { words, client } = this.scene;
    const never = ['invalid_file', 'sign_in_required', 'too_large'].includes(problem.code);
    const arrived = ['answer_failed', 'too_large'].includes(problem.code);
    return h('div', { class: 'trouble', part: 'problem', role: 'alert' }, h('span', {}, `${arrived ? '' : `${words.say('notSent')} `}${troubleOf(problem, words)}`), !never && h('button', { type: 'button', onclick: () => void client.retry(item.key) }, words.say('retry')));
  }

  private actions(item: ChatItem, rated: boolean, preset: string): HTMLElement {
    const { words, client } = this.scene;
    const copy = iconButton('copy', words.say('copy'), () => void copyText(item.text, copy, { copy: words.say('copy'), copied: words.say('copied') }), { part: 'copy' });
    const rate = (name: 'good' | 'bad', value: 'up' | 'down') => iconButton(name, words.say(name), () => void client.rate(item.id as string, item.rating === value ? null : value), { 'aria-pressed': String(item.rating === value) });
    return h('div', { class: 'actions', part: 'actions', 'data-preset': preset }, copy, ...(rated && item.id ? [rate('good', 'up'), rate('bad', 'down')] : []));
  }
}

/** The messages, the greeting before the first of them, and the face that moves along with the answers. */
export class Thread {
  readonly element: HTMLElement;
  readonly newest: HTMLButtonElement;
  private readonly rows = h('div', { class: 'rows', part: 'messages' });
  /** The greeting before the first message. */
  readonly hero: HTMLElement;
  private readonly welcome: HTMLSlotElement;
  private readonly hello: MarkdownView;
  private readonly starters = h('div', { class: 'starters', part: 'starters' });
  private readonly earlier: HTMLButtonElement;
  private readonly activity = h('div', { class: 'row activity', part: 'activity', 'data-role': 'assistant' }, h('span', { class: 'doing' }));
  private readonly guide: HTMLElement;
  private readonly known = new Map<string, MessageRow>();
  private readonly times = new Map<string, HTMLElement>();
  private asked: readonly string[] | null = null;
  private readonly talk = h('div', { class: 'talk' });
  private shown: string | null | undefined;
  private follows = true;
  private stop: (() => void) | null = null;
  private ranAt = 0;

  constructor(
    private readonly scene: Scene,
    big: Face,
    small: Face,
  ) {
    this.hello = new MarkdownView();
    this.welcome = h('slot', { name: 'empty' }, h('div', { class: 'hero-face' }, big.element), h('div', { class: 'hello', part: 'greeting' }, this.hello.element));
    this.welcome.addEventListener('slotchange', () => scene.refresh());
    this.hero = h('section', { class: 'hero', part: 'hero' }, this.welcome);
    this.guide = h('span', { class: 'guide' }, small.element);
    this.earlier = h('button', { type: 'button', class: 'earlier', part: 'earlier', onclick: () => void this.loadEarlier() });
    this.newest = h('button', { type: 'button', class: 'newest', part: 'newest', onclick: () => this.toNewest() }, icon('down'));
    this.talk.append(this.guide, this.rows);
    this.element = h('div', { class: 'thread', part: 'thread', role: 'log', 'aria-live': 'off', tabindex: 0 }, this.hero, this.starters, this.earlier, this.talk);
    for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) this.element.addEventListener(type, () => this.touched(), { passive: true });
    this.element.addEventListener('scroll', () => this.measure(), { passive: true });
  }

  /** The page put a greeting of its own into the chat. */
  get hasOwnGreeting(): boolean {
    return this.welcome.assignedNodes().length > 0;
  }

  update(state: ChatState): void {
    const { words, look } = this.scene;
    const { items, activity, more, conversation } = state;
    const fresh = isFresh(items);
    const shown = fresh ? [] : items;
    const id = conversation?.id ?? null;
    const isOther = this.shown !== id && shown.length > 0 && !shown.some((item) => this.known.has(item.key));
    this.shown = id;
    this.greet(items, fresh);
    put(this.earlier, 'hidden', !more);
    putText(this.earlier, words.say('earlier'));
    put(this.newest, 'aria-label', words.say('newest'));
    put(this.newest, 'title', words.say('newest'));
    const elements: Element[] = [];
    const alive = new Set<string>();
    const newest = shown.reduce((last, item, index) => (item.role === 'assistant' ? index : last), -1);
    shown.forEach((item, index) => {
      const before = shown[index - 1];
      const since = Date.parse(item.createdAt) - (before ? Date.parse(before.createdAt) : Date.now() - 2 * PAUSE_MS);
      if (before ? since > PAUSE_MS : since < PAUSE_MS) elements.push(this.timeRow(item, words.locale));
      alive.add(item.key);
      if (item.role === 'event') return void elements.push(this.eventRow(item, words));
      const row = this.known.get(item.key) ?? new MessageRow(this.scene, !isOther && item.state === 'writing');
      this.known.set(item.key, row);
      row.update(item, { first: before?.role !== item.role || before.event !== null, last: shown[index + 1]?.role !== item.role, newest: index === newest });
      elements.push(row.element);
    });
    for (const [key, row] of this.known) {
      if (alive.has(key)) continue;
      row.remove();
      this.known.delete(key);
    }
    for (const key of this.times.keys()) if (!alive.has(key)) this.times.delete(key);
    if (activity && activity !== 'writing') {
      const doing = activity === 'waiting' && state.problem?.code === 'offline' ? words.say('offline') : words.say(activity);
      putText(this.activity.firstElementChild as Element, doing);
      put(this.activity, 'data-activity', activity);
      elements.push(this.activity);
    }
    const added = elements.at(-1) !== this.rows.lastElementChild;
    arrange(this.rows, elements);
    if (added && items.at(-1)?.role === 'user') this.follows = true;
    put(this.element, 'data-preset', look.preset);
    if (isOther) this.jump();
    else this.run();
  }

  /** Shows the end of the conversation without moving there. */
  jump(): void {
    this.follows = true;
    this.element.scrollTop = this.target();
    this.measure();
    this.run();
  }

  end(): void {
    this.stop?.();
    this.stop = null;
  }

  private greet(items: readonly ChatItem[], fresh: boolean): void {
    const { look, client } = this.scene;
    const greeting = items.find((item) => item.event === 'greeting')?.text ?? '';
    put(this.element, 'data-fresh', fresh);
    put(this.hero, 'data-long', greeting.length > 110);
    if (greeting) this.hello.write(greeting);
    const ready = client.getState().phase !== 'signed-out';
    if (this.asked === look.starters && this.starters.hidden === !(fresh && ready)) return;
    this.asked = look.starters;
    this.starters.hidden = !(fresh && ready);
    this.starters.replaceChildren(
      ...look.starters.map((text, index) => {
        const starter = h('button', { type: 'button', part: 'starter', onclick: () => this.scene.ask(text) }, h('span', {}, text), icon('arrow'));
        starter.style.setProperty('--at', String(index));
        return starter;
      }),
    );
  }

  private timeRow(item: ChatItem, locale: string): HTMLElement {
    const known = this.times.get(item.key) ?? h('time', { class: 'time', part: 'time', datetime: item.createdAt });
    this.times.set(item.key, known);
    putText(known, timeOf(item.createdAt, locale));
    return known;
  }

  private eventRow(item: ChatItem, words: Words): HTMLElement {
    const key = `event:${item.key}`;
    const known = this.times.get(item.key) ?? h('div', { class: 'event', part: 'event', 'data-key': key }, h('span'));
    this.times.set(item.key, known);
    const text = item.event && item.event in EVENTS ? words.say(EVENTS[item.event as keyof typeof EVENTS]) : '';
    putText(known.firstElementChild as Element, text);
    put(known, 'hidden', !text);
    return known;
  }

  private async loadEarlier(): Promise<void> {
    const { element } = this;
    const below = element.scrollHeight - element.scrollTop;
    this.follows = false;
    await this.scene.client.loadEarlier();
    nextFrame(() => (element.scrollTop = element.scrollHeight - below));
  }

  private toNewest(): void {
    this.follows = true;
    this.element.scrollTo({ top: this.element.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' });
    this.element.focus({ preventScroll: true });
  }

  private get bottom(): number {
    return this.element.scrollHeight - this.element.clientHeight;
  }

  /** Where to scroll to: the end, but never past the question that is being answered, so that a long answer is read from its beginning. */
  private target(): number {
    const { items } = this.scene.client.getState();
    if (items.at(-1)?.role === 'assistant' || items.at(-1)?.role === 'user') {
      const question = [...items].reverse().find((item) => item.role === 'user');
      const row = question && this.known.get(question.key)?.element;
      if (row) return Math.max(0, Math.min(this.bottom, this.talk.offsetTop + row.offsetTop - 14));
    }
    return Math.max(0, this.bottom);
  }

  private touched(): void {
    nextFrame(() => {
      if (this.bottom - this.element.scrollTop > 24 && Math.abs(this.target() - this.element.scrollTop) > 24) this.follows = false;
      else if (this.bottom - this.element.scrollTop < 24) this.follows = true;
    });
  }

  private measure(): void {
    put(this.newest, 'data-shown', this.bottom - this.element.scrollTop > 140);
  }

  private guideTo(): void {
    const answers = [...this.known.values()].filter((row) => row.element.dataset.role === 'assistant');
    const at = this.activity.isConnected ? this.activity : (answers.at(-1)?.element ?? null);
    put(this.guide, 'data-shown', Boolean(at));
    if (at) this.guide.style.setProperty('--guide-y', `${at.offsetTop}px`);
  }

  /** Reveals arriving letters and scrolls along, picture by picture, until there is nothing left to do. */
  private run(): void {
    if (this.stop) return;
    const now = performance.now();
    const passed = reducedMotion() || document.visibilityState === 'hidden' ? Infinity : this.ranAt ? now - this.ranAt : 16;
    let moving = false;
    for (const row of this.known.values()) moving = row.step(passed) || moving;
    this.guideTo();
    const { element } = this;
    const distance = this.follows ? this.target() - element.scrollTop : 0;
    if (Math.abs(distance) > 1) {
      const before = element.scrollTop;
      element.scrollTop = before + (Math.abs(distance) < 6 ? distance : distance * partOf(passed, 60));
      moving = moving || Math.abs(element.scrollTop - before) >= 1;
    }
    this.measure();
    this.ranAt = moving ? now : 0;
    if (!moving) return;
    this.stop = nextFrame(() => {
      this.stop = null;
      this.run();
    });
  }
}
