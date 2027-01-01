import type { ChatAppearance, ChatConfig, ChatEvent, ChatSend, FileInfo, Message } from '../../../core/api/types';
import type { Fetch } from '../../../core/http';
import { newId } from '../../../core/id';
import { pause } from '../../../core/pause';
import type { DemoAnswer, DemoQuestion, DemoReply } from './answers';
import { demoAnswer, demoWords } from './answers';
import { Refusal, bodyOf, json, missing, page, refused, streamed, untilLeft } from './answering';
import { DemoDesk } from './desk';
import type { Talk } from './talks';
import { Talks } from './talks';

export interface DemoOptions extends Partial<Pick<ChatConfig, 'signIn' | 'language' | 'greeting' | 'privacyUrl'>> {
  /** The id of the bot. `demo` when left out. */
  id?: string;
  /** The name of the bot. */
  name?: string;
  description?: string;
  starters?: readonly string[];
  features?: Partial<ChatConfig['features']>;
  /** How long a message may be, and how many files of which size go with it. */
  limits?: Partial<ChatConfig['limits']>;
  appearance?: Partial<ChatAppearance>;
  /** What the bot says. Left out: a few answers of a small shop. */
  answer?: DemoAnswer;
  /** How long the bot thinks before its first word, in milliseconds. */
  thinkMs?: number;
  /** How long each word takes, in milliseconds. */
  wordMs?: number;
  /** Who joins after a hand-off, and what they write. null: nobody does. */
  person?: { name: string; text: string; afterMs?: number } | null;
}

export interface DemoSetup {
  apiUrl: string;
  bot: string;
  publishableKey: string;
  fetch: Fetch;
}

export interface DemoServerSetup {
  apiUrl: string;
  secretKey: string;
  publishableKey: string;
  fetch: Fetch;
}

interface Guest {
  id: string;
  session: string;
  signedIn: boolean;
  name: string;
}

const MONTH_MS = 30 * 86_400_000;
const API_URL = 'https://demo.invalid';
const PUBLISHABLE_KEY = 'wzpk_demo';

const busy = () => new Refusal(409, 'conflict', 'conversation_busy', 'The assistant is still answering.', { retryAfter: 1 });

/**
 * A chat API that lives in the page: nothing is sent anywhere and no wizmoni is needed.
 * Use it to design your chat, for screenshots and in your own tests.
 */
export class DemoServer {
  readonly config: ChatConfig;
  private readonly answer: DemoAnswer;
  private readonly person: { name: string; text: string; afterMs: number } | null;
  private readonly thinkMs: number;
  private readonly wordMs: number;
  private readonly guests = new Map<string, Guest>();
  private readonly files = new Map<string, Blob>();
  private readonly talks: Talks;
  private backstage: DemoDesk | null = null;

  constructor(options: DemoOptions = {}) {
    const name = options.name ?? 'Wiz';
    const language = options.language ?? 'en';
    const words = demoWords(language);
    this.config = {
      bot: { id: options.id ?? 'demo', name, description: options.description ?? '' },
      signIn: options.signIn ?? 'optional',
      language,
      greeting: options.greeting ?? words.greeting,
      starters: [...(options.starters ?? words.starters)],
      features: { files: true, rating: true, history: true, person: true, ...options.features },
      limits: { message: 20_000, files: 10, imageBytes: 7_500_000, fileBytes: 20_000_000, totalBytes: 90_000_000, ...options.limits },
      privacyUrl: options.privacyUrl ?? null,
      appearance: { preset: 'aurora', mode: 'auto', accent: '', layout: 'bubble', corner: 'bottom-right', draggable: false, title: name, subtitle: '', avatarUrl: '', teaser: '', ...options.appearance },
    };
    this.answer = options.answer ?? demoAnswer;
    this.person = options.person === null ? null : { afterMs: 2_500, ...(options.person ?? { name: 'Mina', text: words.person }) };
    this.thinkMs = options.thinkMs ?? 700;
    this.wordMs = options.wordMs ?? 28;
    this.talks = new Talks(this.config.bot.id, (change) => this.backstage?.heard(change));
  }

  /** What to give to `createChat`, `<WizmoniChat>` or `ChatClient`. */
  get setup(): DemoSetup {
    return { apiUrl: API_URL, bot: this.config.bot.id, publishableKey: PUBLISHABLE_KEY, fetch: this.fetch };
  }

  /** What to give to `new Wizmoni()`, to try your server code: the same bot, with WhatsApp, Slack and Google Meet. */
  get server(): DemoServerSetup {
    return { apiUrl: API_URL, secretKey: 'wzsk_demo', publishableKey: PUBLISHABLE_KEY, fetch: this.fetch };
  }

  /** What a server sees and what people do elsewhere: tickets, notices, meetings, and conversations on WhatsApp. */
  get desk(): DemoDesk {
    if (this.backstage) return this.backstage;
    this.guests.set('wzcs_demo_wizard', { id: 'user:user-42', session: 's_wizard', signedIn: true, name: 'Wizard' });
    return (this.backstage = new DemoDesk({
      config: this.config,
      talks: this.talks,
      pace: { think: this.thinkMs, word: this.wordMs },
      reply: async (question) => this.saidTo({ files: [], locale: this.config.language, ...question }),
      openSession: ({ id, name = '' }, ttlMs) => this.enter({ id: `user:${id}`, signedIn: true, name }, ttlMs),
      closeSessions: (fits) => {
        const open = [...this.guests].filter(([, { session, id }]) => fits({ id: session, owner: id }));
        open.forEach(([token]) => this.guests.delete(token));
        return open.length;
      },
    }));
  }

  /** A person of the team writes into the newest conversation, or the one with this id. */
  writeAsTeam(text: string, { name = this.person?.name ?? 'Mina', conversationId }: { name?: string; conversationId?: string } = {}): void {
    const talk = conversationId ? this.talks.get(conversationId) : this.talks.where()[0];
    if (!talk) throw new Error('There is no conversation yet.');
    this.talks.move(talk, 'handoff');
    this.talks.add(talk, { role: 'agent', author: name, text });
  }

  /** Opens a session as your server would. */
  openSession(user: { id: string; name?: string }): { token: string; expiresAt: string } {
    const { token, expiresAt } = this.enter({ id: `user:${user.id}`, signedIn: true, name: user.name ?? '' }, 3_600_000);
    return { token, expiresAt };
  }

  fetch: Fetch = async (input, init) => {
    const url = new URL(input);
    const method = init.method ?? 'GET';
    try {
      if (!url.pathname.startsWith('/v1/chat/')) return await this.desk.route(method, url, init);
      return await this.route(method, url, new Headers(init.headers), init);
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return refused(error);
    }
  };

  private async route(method: string, url: URL, headers: Headers, init: RequestInit): Promise<Response> {
    const path = url.pathname.replace(/^\/v1\/chat/, '');
    if (path === `/${this.config.bot.id}/config`) return json(this.config);
    if (method === 'POST' && path === `/${this.config.bot.id}/sessions`) {
      if (this.config.signIn === 'required') throw new Refusal(403, 'permission', 'sign_in_required', 'Only signed-in people may use this chat.');
      const { name = '' } = bodyOf<{ name?: string }>(init.body);
      const { token, expiresAt } = this.enter({ id: `visitor:${newId()}`, signedIn: false, name }, MONTH_MS);
      return json({ token, expiresAt, signedIn: false, name });
    }
    const token = headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const guest = this.guests.get(token);
    if (!guest) throw new Refusal(401, 'authentication', 'session_invalid', 'This chat session is not valid any more.');
    const pass = { signedIn: guest.signedIn, name: guest.name, expiresAt: new Date(Date.now() + MONTH_MS).toISOString() };
    if (path === '/session' && method === 'GET') return json(pass);
    if (path === '/session' && method === 'DELETE') return this.guests.delete(token), json({ ok: true });
    if (path === '/session/renew') return json({ ...pass, token: this.enter(guest, MONTH_MS).token });
    if (path === '/conversations') return json(this.config.features.history ? this.listed(guest, url) : { items: [], next: null });
    if (path === '/messages' && method === 'POST') return this.receive(guest, init);
    const [, kind, id = '', action] = path.split('/');
    if (kind === 'messages') return this.rate(guest, id, bodyOf<{ rating: Message['rating'] }>(init.body));
    if (kind === 'files') {
      const file = this.files.get(decodeURIComponent(id));
      if (!file) throw missing('file_not_found', 'file');
      return new Response(file, { headers: { 'content-type': file.type } });
    }
    const talk = this.own(guest, decodeURIComponent(id));
    if (action === 'messages') return json(this.read(talk, url));
    if (action === 'events') return this.listen(talk, url.searchParams.get('after'), init.signal ?? undefined);
    if (action === 'person') return this.callTeam(talk), json(talk.conversation);
    if (action === 'close') return this.talks.move(talk, 'closed'), json(talk.conversation);
    throw new Refusal(404, 'not_found', 'route_not_found', 'There is no such address.');
  }

  private enter(guest: Omit<Guest, 'session'>, ttlMs: number): { id: string; token: string; expiresAt: string } {
    const token = `wzcs_demo_${newId()}`;
    const session = `s_${newId()}`;
    this.guests.set(token, { ...guest, session });
    return { id: session, token, expiresAt: new Date(Date.now() + ttlMs).toISOString() };
  }

  private own(guest: Guest, id: string): Talk {
    const talk = this.talks.get(id);
    if (!talk || talk.owner !== guest.id) throw missing('conversation_not_found', 'conversation');
    return talk;
  }

  private listed(guest: Guest, url: URL) {
    return page(this.talks.where((talk) => talk.owner === guest.id).map((talk) => talk.conversation), url);
  }

  private read(talk: Talk, url: URL) {
    return page(url.searchParams.get('order') === 'desc' ? [...talk.messages].reverse() : talk.messages, url);
  }

  private callTeam(talk: Talk): void {
    this.talks.move(talk, 'handoff');
    const { person } = this;
    if (person) setTimeout(() => talk.conversation.status === 'handoff' && !talk.messages.some((message) => message.role === 'agent') && this.talks.add(talk, { role: 'agent', author: person.name, text: person.text }), person.afterMs);
  }

  private rate(guest: Guest, messageId: string, { rating }: { rating: Message['rating'] }): Response {
    const message = this.talks.where((talk) => talk.owner === guest.id).map((talk) => this.talks.change(talk, messageId, { rating })).find(Boolean);
    if (!message) throw missing('message_not_found', 'message');
    return json(message);
  }

  private async receive(guest: Guest, init: RequestInit): Promise<Response> {
    const form = init.body instanceof FormData ? init.body : null;
    const input = bodyOf<ChatSend>(form ? form.get('message') : init.body);
    const uploads = form ? form.getAll('files').filter((item): item is File => typeof item !== 'string') : [];
    const text = input.text ?? '';
    const talk = input.conversationId ? this.own(guest, input.conversationId) : this.begin(guest, text || (uploads[0]?.name ?? ''));
    if (talk.sent.has(input.id)) {
      if (talk.conversation.answering) throw busy();
      return streamed<ChatEvent>(() => Promise.resolve(), [{ type: 'conversation', conversation: talk.conversation }, ...talk.messages.slice(talk.messages.findIndex((message) => message.id === talk.sent.get(input.id))).map((message): ChatEvent => ({ type: 'message', message })), { type: 'done' }]);
    }
    if (talk.conversation.answering) throw busy();
    if (talk.conversation.status === 'closed') talk.conversation = { ...talk.conversation, status: 'open' };
    const files = uploads.map((file): FileInfo => {
      const id = `f_${newId()}`;
      this.files.set(id, file);
      return { id, name: file.name, mediaType: file.type, size: file.size, kind: file.type.startsWith('image/') ? 'image' : 'document' };
    });
    const withTeam = talk.conversation.status === 'handoff';
    talk.conversation = { ...talk.conversation, answering: !withTeam };
    const message = this.talks.add(talk, { role: 'user', author: guest.name, text: [...files.map((file) => `[${file.name}]`), text].filter(Boolean).join(' '), files });
    talk.sent.set(input.id, message.id);
    const start: ChatEvent[] = [{ type: 'conversation', conversation: talk.conversation }, { type: 'message', message }];
    if (withTeam) return streamed(() => Promise.resolve(), [...start, { type: 'done' }]);
    return streamed((emit) => this.write(talk, { text, files: files.map((file) => file.name), before: talk.messages.filter((item) => item.role === 'user').length - 1, locale: input.locale ?? '' }, emit), start);
  }

  private begin(guest: Guest, title: string): Talk {
    const talk = this.talks.begin({ owner: guest.id, channel: 'web', contact: { id: guest.id.replace(/^user:/, ''), name: guest.name }, title });
    if (this.config.greeting) this.talks.add(talk, { role: 'assistant', author: this.config.bot.name, event: 'greeting', text: this.config.greeting });
    return talk;
  }

  private async saidTo(question: DemoQuestion): Promise<DemoReply> {
    const said = await this.answer(question);
    return typeof said === 'string' ? { text: said } : said;
  }

  private async write(talk: Talk, question: DemoQuestion, emit: (event: ChatEvent) => void): Promise<void> {
    emit({ type: 'activity', activity: 'thinking' });
    const reply = await this.saidTo(question);
    await pause(this.thinkMs);
    if (reply.reads) {
      emit({ type: 'activity', activity: 'reading' });
      await pause(this.thinkMs * 1.5);
    }
    for (const word of reply.text.match(/\s*\S+/g) ?? []) {
      emit({ type: 'delta', text: word });
      if (this.wordMs) await pause(this.wordMs);
    }
    talk.conversation = { ...talk.conversation, answering: false };
    emit({ type: 'message', message: this.talks.add(talk, { role: 'assistant', author: this.config.bot.name, text: reply.text }) });
    if (reply.handOff) {
      this.callTeam(talk);
      emit({ type: 'message', message: talk.messages.at(-1) as Message });
    }
    emit({ type: 'conversation', conversation: talk.conversation });
    emit({ type: 'done' });
  }

  private listen(talk: Talk, after: string | null, signal: AbortSignal | undefined): Response {
    const missed = talk.messages.slice(after ? talk.messages.findIndex((message) => message.id === after) + 1 : 0);
    return streamed<ChatEvent>(
      (emit) => {
        talk.listeners.add(emit);
        return untilLeft(signal);
      },
      [{ type: 'conversation', conversation: talk.conversation }, ...missed.map((message): ChatEvent => ({ type: 'message', message }))],
      (emit) => void talk.listeners.delete(emit),
    );
  }
}

/** Everything a chat needs to run without wizmoni: `createChat({ ...createDemo(), preset: 'candy' })`. */
export function createDemo(options?: DemoOptions): DemoSetup {
  return new DemoServer(options).setup;
}
