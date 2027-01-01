import { CHAT_ROUTES } from '../../../core/api/routes';
import type { ChatConfig, ChatConversation, ChatEvent, ChatSend, Message } from '../../../core/api/types';
import type { Handler } from '../../../core/emitter';
import { Emitter } from '../../../core/emitter';
import { WizmoniApiError, WizmoniConnectionError, WizmoniError, isApiError } from '../../../core/errors';
import { follow } from '../../../core/follow';
import type { Fetch } from '../../../core/http';
import { Transport, mayRetry } from '../../../core/http';
import { newId } from '../../../core/id';
import { backoff, pause } from '../../../core/pause';
import type { AskSession, ChatApi } from './passes';
import { Passes, sessionFrom } from './passes';
import type { ChatFile, ChatHistory, ChatItem, ChatProblem, ChatState } from './state';
import { EMPTY, GREETING, change, greetingItem, insert, itemOf, lastId, place, problemOf } from './state';
import type { Store } from './surroundings';
import { currentPage, isOffline, isPageVisible, onAwake, onPageVisible, pageLanguage, storeOf } from './surroundings';

export interface ChatClientOptions {
  /** The address of the API, such as https://wizmoni.example.com. */
  apiUrl: string;
  /** The id of the bot. */
  bot: string;
  /** The publishable key (wzpk_…) that works on this site. */
  publishableKey: string;
  /** An address on your own site that answers with a session for whoever is signed in there. */
  sessionUrl?: string;
  /** The same as a function of your own. Answer null when nobody is signed in. */
  getSession?: AskSession;
  /** What to call a visitor, when your page knows it. */
  name?: string;
  /** The language of the person, such as `en` or `tr-TR`. Left out: the language of the page. */
  locale?: string;
  /** Tell the bot which page the person is on, without its query string. On when left out. */
  page?: boolean;
  /** Remember visitors in this browser, so that they find their conversation again. On when left out. */
  remember?: boolean;
  /** Go on with the last conversation when it is younger than this many hours. 24 when left out; 0 always starts a new one. */
  resumeHours?: number;
  /** Your own fetch, for example the one of `createDemo()`. */
  fetch?: Fetch;
}

export interface ChatEvents {
  /** The bot or your team wrote something new. */
  message: ChatItem;
  /** A conversation began, went to your team, came back or ended. */
  conversation: ChatConversation;
  /** Something did not work. */
  problem: ChatProblem;
}

interface Letter {
  id: string;
  text: string;
  files: readonly File[];
}

const PAGE = 30;
const LISTED = 20;
const MOST_BREAKS = 5;
const BUSY_MS = 300_000;
const ANSWER = ':answer';

function checked(options: ChatClientOptions): ChatClientOptions {
  for (const name of ['apiUrl', 'bot', 'publishableKey'] as const) if (!options[name]) throw new WizmoniError(`${name} is missing.`);
  if (options.publishableKey.startsWith('wzsk_')) throw new WizmoniError('This is a secret key. Never put it in a page; revoke it now and use a publishable key (wzpk_…) here.');
  return options;
}

function chosen(file: File): ChatFile {
  return { id: null, name: file.name, mediaType: file.type, size: file.size, kind: file.type.startsWith('image/') ? 'image' : 'document', source: file };
}

function stub(id: string): ChatConversation {
  const now = new Date().toISOString();
  return { id, status: 'open', title: '', messageCount: 0, answering: false, createdAt: now, lastMessageAt: now };
}

/** A chat without a face: it sends, streams, reconnects and remembers. Read `getState()` and draw it as you like. */
export class ChatClient {
  readonly options: ChatClientOptions;
  private readonly api: ChatApi;
  private readonly passes: Passes;
  private readonly events = new Emitter<ChatEvents>();
  private readonly listeners = new Set<() => void>();
  private readonly letters = new Map<string, Letter>();
  private state = EMPTY;
  private asked: Promise<ChatConfig> | null = null;
  private loading: Promise<void> | null = null;
  private failure: unknown = null;
  private era = 0;
  private line: Promise<void> = Promise.resolve();
  private talk = new AbortController();
  private older: string | null = null;
  private olderTalks: string | null = null;
  private sending = 0;
  private held: Message[] = [];
  private watched: { id: string; stop: AbortController } | null = null;
  private connections = 0;
  private visible = false;
  private wantsNew = false;

  constructor(options: ChatClientOptions) {
    this.options = checked(options);
    this.api = new Transport(CHAT_ROUTES, { apiUrl: options.apiUrl, fetch: options.fetch, headers: { 'x-wizmoni-key': options.publishableKey }, credentials: 'omit' });
    const fetcher: Fetch = options.fetch ?? ((input, init) => fetch(input, init));
    this.passes = new Passes({ api: this.api, bot: options.bot, name: options.name, ask: options.getSession ?? (options.sessionUrl ? sessionFrom(options.sessionUrl, fetcher) : null), store: storeOf(options.remember === false ? 'sessionStorage' : 'localStorage') });
  }

  /** The state now. It is never changed in place, so comparing two of them tells whether something happened. */
  getState = (): ChatState => this.state;

  /** Calls back after every change of the state; the function it gives back ends that. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  on<T extends keyof ChatEvents>(type: T, handler: Handler<ChatEvents[T]>): () => void {
    return this.events.on(type, handler);
  }

  /** Follows what the team writes for as long as it is connected. The function it gives back ends that. */
  connect(): () => void {
    const forget = onPageVisible(() => this.look());
    this.connections += 1;
    this.look();
    let connected = true;
    return () => {
      if (!connected) return;
      connected = false;
      forget();
      this.connections -= 1;
      this.tune();
    };
  }

  /** Tell it whether the chat is on screen: what arrives while it is not is counted as unread. */
  setVisible(visible: boolean): void {
    this.visible = visible;
    this.look();
  }

  /** How the bot is set up in the console: its name, look, language and limits. */
  config(): Promise<ChatConfig> {
    this.asked ??= this.api.call('chat.config', { params: { botId: this.options.bot } }).then(
      (config) => {
        this.apply(config);
        return config;
      },
      (error: unknown) => {
        this.asked = null;
        throw error;
      },
    );
    return this.asked;
  }

  /** Uses a config you already have until the API has answered. */
  prime(config: ChatConfig): void {
    if (!this.state.config) this.apply(config);
  }

  /** Finds out who is chatting and opens their last conversation. `send()` does it by itself. */
  load(): Promise<void> {
    if (this.state.phase === 'ready') return Promise.resolve();
    if (this.loading) return this.loading;
    const run = this.begin(this.era).finally(() => {
      if (this.loading === run) this.loading = null;
    });
    this.loading = run;
    return run;
  }

  /** Loads the chat only when the person is waiting for an answer of your team from an earlier page. */
  async catchUp(): Promise<void> {
    await this.config();
    if (this.passes.store.get(this.key('waiting'))) await this.load();
  }

  /** Sends a message. It is on screen at once; whether it arrived and what the bot answers is in the state. */
  send(text: string, { files = [] }: { files?: readonly File[] } = {}): Promise<void> {
    const words = text.trim();
    if (!words && !files.length) return Promise.resolve();
    const id = newId();
    this.letters.set(id, { id, text: words, files });
    const item: ChatItem = { key: id, id: null, role: 'user', event: null, author: '', text: words, files: files.map(chosen), rating: null, createdAt: new Date().toISOString(), state: 'queued', problem: null };
    this.set({ items: [...this.state.items, item], problem: null });
    return this.queue(id);
  }

  /** Sends a message that failed once more. It is never answered twice. */
  retry(key: string): Promise<void> {
    if (!this.letters.has(key) || this.state.items.find((item) => item.key === key)?.state !== 'failed') return Promise.resolve();
    this.edit(key, { state: 'queued', problem: null });
    return this.queue(key);
  }

  /** Hands the conversation to a person of your team. */
  askForPerson(): Promise<boolean> {
    return this.move('chat.person');
  }

  /** Ends the conversation. Writing again opens it once more. */
  finish(): Promise<boolean> {
    return this.move('chat.close');
  }

  /** Clears the screen; the next message starts a new conversation. */
  startNew(): void {
    this.leave();
    this.wantsNew = this.state.phase !== 'ready';
    this.store.remove(this.key('place'));
  }

  /** Shows an earlier conversation. */
  async openConversation(id: string): Promise<void> {
    if (this.state.conversation?.id === id) return;
    const known = this.state.history?.items.find((item) => item.id === id);
    await this.attempt(() => this.show(known ?? stub(id)));
  }

  /** Reads the earlier conversations into `state.history`, or with `more` the older ones after them. */
  async loadHistory({ more = false }: { more?: boolean } = {}): Promise<void> {
    await this.load();
    await this.attempt(async () => {
      const cursor = more ? (this.olderTalks ?? undefined) : undefined;
      if (more && !cursor) return;
      const page = await this.listed(cursor);
      this.set({ history: more ? { items: [...(this.state.history?.items ?? []), ...page.items], more: page.more } : page });
    });
  }

  /** Reads older messages of the conversation in front of those on screen. */
  async loadEarlier(): Promise<void> {
    const { conversation } = this.state;
    const cursor = this.older;
    if (!conversation || !cursor) return;
    this.older = null;
    const { signal } = this.talk;
    const done = await this.attempt(async () => {
      const page = await this.read(conversation.id, signal, cursor);
      if (signal.aborted || !page) return;
      this.older = page.next;
      const known = new Set(this.state.items.map((item) => item.id));
      this.set({ items: [...page.items.filter((message) => !known.has(message.id)).map((message) => itemOf(message)), ...this.state.items], more: Boolean(page.next) });
    });
    if (!done && !signal.aborted) this.older = cursor;
  }

  /** Rates an answer; null takes the rating back. */
  async rate(messageId: string, rating: 'up' | 'down' | null, comment?: string): Promise<boolean> {
    const item = this.state.items.find((known) => known.id === messageId);
    if (!item) return false;
    this.edit(item.key, { rating });
    const done = await this.attempt(() => this.passes.use((_, headers) => this.api.call('chat.rate', { params: { messageId }, body: { rating, ...(comment ? { comment } : {}) }, headers, again: true })));
    if (!done) this.edit(item.key, { rating: item.rating });
    return done;
  }

  /** A file of the conversation. Only the person it belongs to can read it, so it has no address of its own. */
  async file(fileId: string): Promise<Blob> {
    const blob = await this.passes.use((_, headers) => this.api.file('chat.file', { params: { fileId }, headers }));
    if (!blob) throw new WizmoniError('Nobody is signed in.');
    return blob;
  }

  /** Call it after somebody signed in or out on your site: the chat asks your server again and shows their conversations. */
  identityChanged(): Promise<void> {
    this.passes.forget({ visitor: false });
    return this.restart();
  }

  /** Ends the chat on this device: the session is closed and nothing of it is kept in the browser. */
  async signOut(): Promise<void> {
    await this.passes.use((_, headers) => this.api.call('chat.end', { headers, maxRetries: 0 })).catch(() => undefined);
    this.passes.forget({ visitor: true });
    for (const name of ['place', 'waiting']) this.store.remove(this.key(name));
    await this.restart();
  }

  private get store(): Store {
    return this.passes.store;
  }

  private key(name: string): string {
    return `wizmoni:${this.options.bot}:${name}`;
  }

  private set(changes: Partial<ChatState>): void {
    this.state = { ...this.state, ...changes };
    for (const listener of [...this.listeners]) listener();
  }

  private edit(key: string, changes: Partial<ChatItem>): void {
    this.set({ items: change(this.state.items, key, changes) });
  }

  private get greeting(): ChatItem[] {
    const { config } = this.state;
    return config ? greetingItem(config.greeting, config.bot.name) : [];
  }

  private apply(config: ChatConfig): void {
    const { items, conversation } = this.state;
    this.passes.visitors = config.signIn === 'optional';
    if (!config.features.history && this.options.remember !== false) this.passes.store = storeOf('sessionStorage');
    this.set({ config, ...(conversation ? {} : { items: [...greetingItem(config.greeting, config.bot.name), ...items.filter((item) => item.key !== GREETING)] }) });
  }

  private report(error: unknown): ChatProblem {
    const problem = problemOf(error, isOffline());
    this.events.emit('problem', problem);
    return problem;
  }

  private async attempt(work: () => Promise<unknown>): Promise<boolean> {
    try {
      await work();
      return true;
    } catch (error) {
      this.set({ problem: this.report(error) });
      return false;
    }
  }

  private async begin(era: number): Promise<void> {
    this.set({ phase: 'loading', problem: null });
    try {
      const config = await this.config();
      const pass = await this.passes.get({ open: false });
      if (era !== this.era) return;
      this.set({ signedIn: pass?.signedIn ?? false });
      if (!pass && config.signIn === 'required') {
        if (!this.options.sessionUrl && !this.options.getSession) console.warn('[wizmoni] Only signed-in people may use this chat, and the page gives neither sessionUrl nor getSession. See https://github.com/ChessWizard/wizmoni-sdk/blob/main/docs/en/bots/02-web-chat.md');
        this.set({ phase: 'signed-out' });
        return;
      }
      if (pass) await this.resume(config);
      if (era !== this.era) return;
      this.set({ phase: 'ready' });
      this.tune();
    } catch (error) {
      if (era !== this.era) return;
      this.failure = error;
      this.set({ phase: 'failed', problem: this.report(error) });
    }
  }

  private async restart(): Promise<void> {
    const used = this.state.phase !== 'idle';
    this.era += 1;
    this.loading = null;
    this.leave();
    this.set({ phase: 'idle', signedIn: false, history: null, unread: 0 });
    if (used) await this.load();
  }

  private async resume(config: ChatConfig): Promise<void> {
    if (this.letters.size) return;
    try {
      if (!config.features.history) {
        const id = this.store.get(this.key('place'));
        if (id) await this.show(stub(id));
        return;
      }
      const history = await this.listed();
      this.set({ history });
      const last = history.items.find((item) => item.status === 'handoff') ?? history.items[0];
      if (!last || this.wantsNew || this.letters.size) return;
      const age = Date.now() - Date.parse(last.lastMessageAt);
      if (last.status === 'handoff' || last.answering || (last.status === 'open' && age < (this.options.resumeHours ?? 24) * 3_600_000)) await this.show(last);
      else this.store.remove(this.key('waiting'));
    } catch (error) {
      if (!isApiError(error, 'conversation_not_found')) throw error;
      for (const name of ['place', 'waiting']) this.store.remove(this.key(name));
    }
  }

  private async listed(cursor?: string): Promise<ChatHistory> {
    const page = await this.passes.use((_, headers) => this.api.call('chat.conversations', { query: { cursor, limit: LISTED }, headers }));
    this.olderTalks = page?.next ?? null;
    return { items: page?.items ?? [], more: Boolean(page?.next) };
  }

  private read(conversationId: string, signal: AbortSignal, cursor?: string) {
    return this.passes.use((_, headers) => this.api.call('chat.messages', { params: { conversationId }, query: { order: 'desc', limit: PAGE, cursor }, headers, signal })).then((page) => page && { items: [...page.items].reverse(), next: page.next });
  }

  private async show(conversation: ChatConversation): Promise<void> {
    this.leave();
    const { signal } = this.talk;
    const page = await this.read(conversation.id, signal);
    if (!page || signal.aborted) return;
    this.older = page.next;
    this.settle(conversation);
    this.set({ items: page.items.map((message) => itemOf(message)), more: Boolean(page.next), activity: conversation.answering ? 'thinking' : null });
    this.tune();
  }

  private leave(): void {
    this.wantsNew = false;
    this.talk.abort();
    this.talk = new AbortController();
    this.letters.clear();
    this.held = [];
    this.line = Promise.resolve();
    this.sending = 0;
    this.older = null;
    this.set({ conversation: null, items: this.greeting, more: false, activity: null, problem: null });
    this.tune();
  }

  private settle(conversation: ChatConversation): void {
    const before = this.state.conversation;
    const { history } = this.state;
    const listed = history?.items.some((item) => item.id === conversation.id);
    this.set({ conversation, ...(history ? { history: { ...history, items: listed ? history.items.map((item) => (item.id === conversation.id ? conversation : item)) : [conversation, ...history.items] } } : {}) });
    if (!this.state.config?.features.history) this.store.set(this.key('place'), conversation.id);
    if (conversation.status === 'handoff') this.store.set(this.key('waiting'), conversation.id);
    else this.store.remove(this.key('waiting'));
    if (before?.id !== conversation.id || before.status !== conversation.status) this.events.emit('conversation', conversation);
    this.tune();
  }

  private async move(route: 'chat.person' | 'chat.close'): Promise<boolean> {
    const { conversation } = this.state;
    if (!conversation) return false;
    return this.attempt(async () => {
      const next = await this.passes.use((_, headers) => this.api.call(route, { params: { conversationId: conversation.id }, headers, again: true }));
      if (next && this.state.conversation?.id === next.id) this.settle(next);
    });
  }

  private queue(key: string): Promise<void> {
    const { signal } = this.talk;
    const turn = this.line.then(() => (signal.aborted ? undefined : this.deliver(key, signal)));
    this.line = turn;
    return turn;
  }

  private async deliver(key: string, signal: AbortSignal): Promise<void> {
    this.sending += 1;
    this.edit(key, { state: 'sending' });
    const started = Date.now();
    let breaks = 0;
    for (;;) {
      try {
        await this.converse(key, signal);
        break;
      } catch (error) {
        if (signal.aborted) return;
        const waitMs = this.waitAfter(error, breaks, started);
        if (waitMs === null) {
          this.giveUp(key, error);
          break;
        }
        if (!isApiError(error, 'conversation_busy', 'conversation_not_found')) breaks += 1;
        if (waitMs > 0) {
          this.set({ activity: isApiError(error, 'conversation_busy') ? 'thinking' : 'waiting', problem: problemOf(error, isOffline()) });
          await this.rest(waitMs, signal);
        }
        if (signal.aborted) return;
      }
    }
    if (signal.aborted) return;
    this.sending -= 1;
    const held = this.held.splice(0);
    held.forEach((message) => this.take(message));
  }

  private waitAfter(error: unknown, breaks: number, started: number): number | null {
    if (isApiError(error, 'conversation_not_found') && this.state.conversation) {
      this.set({ conversation: null });
      return 0;
    }
    if (isApiError(error, 'conversation_busy')) return Date.now() - started < BUSY_MS ? (error.retryAfter ?? 3) * 1000 : null;
    if (!mayRetry(error, true)) return null;
    if (isOffline()) return Date.now() - started < BUSY_MS ? BUSY_MS : null;
    if (breaks >= MOST_BREAKS) return null;
    return Math.max(isApiError(error) ? (error.retryAfter ?? 0) * 1000 : 0, backoff(breaks, { first: 800 }));
  }

  private async rest(waitMs: number, signal: AbortSignal): Promise<void> {
    const early = new AbortController();
    const stop = () => early.abort();
    signal.addEventListener('abort', stop, { once: true });
    const forget = onAwake(stop);
    await pause(waitMs, early.signal).catch(() => undefined);
    forget();
    signal.removeEventListener('abort', stop);
  }

  private async ready(): Promise<void> {
    if (this.state.phase !== 'ready') await this.load();
    if (this.state.phase === 'failed') throw this.failure;
    if (this.state.phase === 'signed-out') throw new WizmoniApiError({ status: 403, type: 'permission', code: 'sign_in_required', message: 'Only people who are signed in may use this chat.' });
  }

  private async converse(key: string, signal: AbortSignal): Promise<void> {
    await this.ready();
    const letter = this.letters.get(key);
    if (!letter || signal.aborted) return;
    const page = this.options.page === false ? undefined : currentPage();
    const finished = await this.passes.use(
      async (pass, headers) => {
        if (pass.signedIn !== this.state.signedIn) this.set({ signedIn: pass.signedIn });
        const body: ChatSend = { id: letter.id, text: letter.text, conversationId: this.state.conversation?.id, page, locale: (this.options.locale ?? pageLanguage()).slice(0, 20) || undefined };
        const input = { body, headers, signal, again: true, maxRetries: 0, ...(letter.files.length ? { form: parcel(body, letter.files), timeoutMs: 180_000 } : {}) };
        const answer = { begun: false };
        for await (const { data } of this.api.stream('chat.send', input)) {
          if (signal.aborted) return true;
          if (data.type === 'error') throw new WizmoniApiError({ status: 502, ...data.error });
          if (data.type === 'done') return true;
          this.hear(key, data, answer);
        }
        return false;
      },
      { open: true },
    );
    if (finished === null) throw new WizmoniApiError({ status: 403, type: 'permission', code: 'sign_in_required', message: 'Only people who are signed in may use this chat.' });
    if (!finished) throw new WizmoniConnectionError('The connection ended before the answer was finished.');
    if (signal.aborted) return;
    this.letters.delete(key);
    this.set({ activity: null, problem: null, items: this.state.items.filter((item) => item.state !== 'writing') });
  }

  private hear(key: string, event: ChatEvent, answer: { begun: boolean }): void {
    const answerKey = `${key}${ANSWER}`;
    const { items } = this.state;
    if (event.type === 'conversation') this.settle(event.conversation);
    else if (event.type === 'activity') this.set({ activity: event.activity, problem: null });
    else if (event.type === 'delta') {
      const before = items.find((item) => item.key === answerKey);
      const text = answer.begun && before ? before.text + event.text : event.text;
      answer.begun = true;
      const next: ChatItem = { key: answerKey, id: null, role: 'assistant', event: null, author: this.state.config?.bot.name ?? '', text, files: [], rating: null, createdAt: before?.createdAt ?? new Date().toISOString(), state: 'writing', problem: null };
      this.set({ activity: 'writing', problem: null, items: before ? items.map((item) => (item === before ? next : item)) : insert(items, next) });
    } else if (event.type === 'message') {
      const { message } = event;
      const before = items.find((item) => item.key === answerKey);
      if (message.role === 'user' && items.find((item) => item.key === key)?.id === null) this.set({ items: place(items, message, key) });
      else this.take(message, message.role === 'assistant' && (!before || before.state === 'writing') ? answerKey : undefined);
    }
  }

  private take(message: Message, key?: string): void {
    const known = this.state.items.some((item) => item.id === message.id);
    const items = place(this.state.items, message, key);
    const written = !known && (message.role === 'assistant' || message.role === 'agent') && message.event !== 'greeting';
    this.set({ items, ...(written && !this.isLookedAt() ? { unread: this.state.unread + 1 } : {}) });
    const item = written ? items.find((next) => next.id === message.id) : undefined;
    if (item) this.events.emit('message', item);
  }

  private giveUp(key: string, error: unknown): void {
    const problem = this.report(error);
    const items = this.state.items.filter((item) => item.key !== `${key}${ANSWER}` || item.state !== 'writing');
    this.set({ items: change(items, key, { state: 'failed', problem }), activity: null, problem: null, ...(problem.code === 'sign_in_required' ? { phase: 'signed-out' } : {}) });
  }

  private isLookedAt(): boolean {
    return this.visible && isPageVisible();
  }

  private look(): void {
    if (this.state.unread && this.isLookedAt()) this.set({ unread: 0 });
    this.tune();
  }

  private tune(): void {
    const { conversation } = this.state;
    const wanted = this.connections > 0 && isPageVisible() && conversation && (this.visible || conversation.status === 'handoff') ? conversation.id : null;
    if (wanted === (this.watched?.id ?? null)) return;
    this.watched?.stop.abort();
    this.watched = null;
    if (wanted) void this.watch(wanted);
  }

  private async watch(conversationId: string): Promise<void> {
    const stop = new AbortController();
    const watched = { id: conversationId, stop };
    this.watched = watched;
    const open = () => this.passes.stream((headers) => this.api.stream('chat.listen', { params: { conversationId }, query: { after: lastId(this.state.items) }, headers, signal: stop.signal }));
    try {
      for await (const { data } of follow(open, { signal: stop.signal, wake: onAwake })) {
        if (data.type === 'conversation') {
          this.settle(data.conversation);
          if (!this.sending) this.set({ activity: data.conversation.answering ? 'thinking' : null });
        } else if (data.type === 'message') {
          if (this.sending) this.held.push(data.message);
          else this.take(data.message);
        }
      }
    } catch (error) {
      if (!stop.signal.aborted) this.report(error);
    }
  }
}

function parcel(body: ChatSend, files: readonly File[]): FormData {
  const form = new FormData();
  form.set('message', JSON.stringify(body));
  for (const file of files) form.append('files', file, file.name);
  return form;
}
