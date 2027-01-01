import { SERVER_ROUTES } from '../../../core/api/routes';
import type { Answer, AskEvent, AskInput, Bot, BotEvent, BotStorage, BotStorageUpdate, ChannelAbility, ChatConfig, ConversationEvent, ConversationStatus, ExportEvent, KeyInfo, Meeting, MeetingDetail, MeetingInput, Notice, NoticeInput, NoticeUpdate, ReplyInput, Scope, SessionInput, Ticket, TicketCommentInput, TicketEntry, TicketInput, TicketUpdate, WhatsAppContent, WhatsAppInput } from '../../../core/api/types';
import { newId } from '../../../core/id';
import { VERSION } from '../../../core/version';
import type { DemoReply } from './answers';
import { Refusal, bodyOf, json, missing, page, streamed, untilLeft } from './answering';
import { deskWords } from './samples';
import type { Talk, TalkChange, Talks } from './talks';

const DAY_MS = 86_400_000;
const SCOPES: Scope[] = ['bots:read', 'bots:ask', 'sessions:write', 'conversations:read', 'conversations:write', 'conversations:delete', 'storage:read', 'storage:write', 'whatsapp:send', 'slack:send', 'tickets:read', 'tickets:write', 'meetings:read', 'meetings:write', 'events:read'];
const CAN: Record<'web' | 'whatsapp' | 'slack' | 'meet', ChannelAbility[]> = {
  web: ['chat', 'sessions', 'files', 'rating', 'person'],
  whatsapp: ['chat', 'text', 'media', 'buttons', 'list', 'link', 'location', 'template'],
  slack: ['chat', 'notice', 'ticket'],
  meet: ['join', 'schedule', 'chat', 'speak', 'transcript', 'report'],
};

type Happening = BotEvent extends infer E ? (E extends BotEvent ? Omit<E, 'id' | 'botId' | 'createdAt'> : never) : never;

export interface PostedNotice {
  notice: Notice;
  content: NoticeInput;
  /** It was changed after it was posted. */
  edited: boolean;
  at: string;
}

export interface OpenTicket {
  ticket: Ticket;
  entries: TicketEntry[];
}

export interface DeskParts {
  config: ChatConfig;
  talks: Talks;
  reply(question: { text: string; before: number }): Promise<DemoReply>;
  /** How long things take, in milliseconds. */
  pace: { think: number; word: number };
  openSession(user: SessionInput['user'], ttlMs: number): { id: string; token: string; expiresAt: string };
  closeSessions(fits: (session: { id: string; owner: string }) => boolean): number;
}

/** What a WhatsApp message says when only words are kept. */
export function wordsOf(message: WhatsAppContent): string {
  if (message.type === 'media') return message.caption ?? message.filename ?? message.url;
  if (message.type === 'link') return `${message.text}\n${message.url}`;
  if (message.type === 'template') return message.preview ?? [message.name, ...Object.values(message.values ?? {})].join(' · ');
  return message.text;
}

const digits = (value: string) => value.replace(/\D/g, '');
const later = (ms: number, work: () => void) => void setTimeout(work, ms);

/** The side of the demo that only a server sees: conversations on every channel, tickets, notices, meetings and events of a small shop. */
export class DemoDesk {
  readonly notices: PostedNotice[] = [];
  readonly tickets = new Map<string, OpenTicket>();
  readonly meetings = new Map<string, MeetingDetail>();
  /** What was sent on WhatsApp, with its buttons and files, by the id of the message. */
  readonly contents = new Map<string, WhatsAppContent>();
  private readonly events: BotEvent[] = [];
  private readonly listeners = new Set<(event: BotEvent) => void>();
  /** The conversations on every channel. */
  readonly talks: Talks;
  private readonly words;
  private storage: BotStorage = { keep: 'all', quietHours: 24, days: 90, localDays: 30, mask: true, database: null, databases: [], held: { conversations: 0, messages: 0, estimated: false, oldestAt: null }, waiting: 0 };
  private isOpen = false;

  constructor(private readonly parts: DeskParts) {
    this.words = deskWords(parts.config.language);
    this.talks = parts.talks;
    this.fill();
    this.isOpen = true;
  }

  /** Calls back for everything that happens; the function it gives back ends that. */
  watch(listener: (event: BotEvent) => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** The conversations, tickets and meetings that are there before anything is done. */
  private fill(): void {
    const { person, order, invoice, meeting } = this.words;
    const { talks, config } = this.parts;
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
    const talk = (id: string, channel: 'whatsapp' | 'web', { title, lines }: { title: string; lines: { role: 'user' | 'assistant' | 'agent' | 'event'; text: string; author?: string }[] }, minutes: number) => {
      const began = talks.begin({ id, title, at: ago(minutes), owner: channel === 'web' ? `user:${person.id}` : `whatsapp:${person.phone}`, channel, contact: { id: channel === 'web' ? person.id : person.phone, name: person.name } });
      lines.forEach((line, index) => talks.add(began, { author: line.role === 'assistant' ? config.bot.name : '', ...line, createdAt: ago(minutes - index), delivery: channel === 'whatsapp' && line.role === 'assistant' ? 'read' : null }));
      return began;
    };
    talk('c_order', 'whatsapp', order, 30);
    const waiting = talk('c_invoice', 'web', invoice, 95);
    talks.add(waiting, { role: 'event', event: 'handoff', text: '', createdAt: ago(93) });
    talks.add(waiting, { role: 'agent', author: invoice.assignee, text: invoice.comment, createdAt: ago(84) });
    waiting.conversation = { ...waiting.conversation, status: 'handoff' };
    const opened = this.open({ ...invoice.ticket, conversationId: 'c_invoice' }, { id: 't_invoice', number: 17, at: ago(92) });
    opened.ticket = { ...opened.ticket, status: 'in_progress', assignee: invoice.assignee, updatedAt: ago(84) };
    opened.entries.push({ id: 'e_taken', kind: 'status', source: 'slack', author: invoice.assignee, text: 'in_progress', createdAt: ago(86) }, { id: 'e_first', kind: 'comment', source: 'slack', author: invoice.assignee, text: invoice.comment, createdAt: ago(84) });
    const began = Date.now() - 2 * DAY_MS;
    this.meetings.set('g_weekly', {
      meeting: { id: 'g_weekly', botId: config.bot.id, title: meeting.title, url: 'https://meet.google.com/abc-defg-hij', status: 'ended', mode: 'notes', joinAt: null, startedAt: new Date(began).toISOString(), endedAt: new Date(began + 25 * 60_000).toISOString(), answers: 0, report: 'ready', openItems: 2, error: null, createdAt: new Date(began).toISOString() },
      transcript: meeting.talk.map(([speaker, text], index) => ({ id: `l_${index}`, kind: 'speech', speaker, text, at: new Date(began + index * 40_000).toISOString() })),
      report: { ...meeting.report, writtenAt: new Date(began + 26 * 60_000).toISOString() },
      items: meeting.items.map((item) => ({ ...item, done: false })),
    });
  }

  /** Someone writes on WhatsApp or on the site, and the bot answers when the conversation is with it. */
  personWrites(conversationId: string, text: string): void {
    const talk = this.talk(conversationId);
    const { talks } = this.parts;
    if (talk.conversation.status === 'closed') talks.move(talk, 'open');
    talks.add(talk, { role: 'user', author: talk.contact.name, text });
    if (talk.conversation.status === 'open') void this.answerIn(talk, text);
  }

  /** The team writes under a ticket in Slack; when it belongs to a conversation, the person reads it there. */
  teamComments(ticketId: string, text: string, author = 'Mina'): void {
    const { ticket } = this.ticket(ticketId);
    this.write(ticketId, { kind: 'comment', source: 'slack', author, text });
    const talk = ticket.conversationId ? this.parts.talks.get(ticket.conversationId) : undefined;
    if (!talk) return;
    this.parts.talks.move(talk, 'handoff');
    this.parts.talks.add(talk, { role: 'agent', author, text });
  }

  /** The team takes a ticket or resolves it with the buttons of its card. */
  teamMoves(ticketId: string, status: Ticket['status'], author = 'Mina'): void {
    this.changeTicket(ticketId, { status, ...(status === 'in_progress' ? { assignee: author } : {}) }, 'slack', author);
  }

  /** The bot goes to a call now, listens and writes its notes. */
  sendToCall(url: string): Meeting {
    return this.join({ url });
  }

  /** The call is over. */
  endCall(meetingId: string): void {
    this.end(meetingId);
  }

  heard(change: TalkChange): void {
    const { talk } = change;
    if (change.type === 'conversation.deleted') return this.happened({ type: change.type, conversationId: talk.conversation.id, channel: talk.channel });
    const conversation = this.parts.talks.view(talk);
    if ('message' in change) this.happened({ type: change.type, conversation, message: change.message });
    else this.happened({ type: 'conversation.updated', conversation });
  }

  async route(method: string, url: URL, init: RequestInit): Promise<Response> {
    const found = match(method, url.pathname);
    if (!found) throw new Refusal(404, 'not_found', 'route_not_found', 'There is no such address.');
    const { name, params } = found;
    const { config, talks } = this.parts;
    const query = url.searchParams;
    const at = (key: string) => params[key] ?? '';
    if (params.botId !== undefined && params.botId !== config.bot.id) throw missing('bot_not_found', 'bot');
    const talk = () => this.talk(at('conversationId'));
    switch (name) {
      case 'key.get':
        return json({ name: 'Demo', hint: 'wzsk_demo', scopes: SCOPES, allBots: true, botIds: [], expiresAt: null, server: { version: VERSION } } satisfies KeyInfo);
      case 'bots.list':
        return json({ items: [this.bot()] });
      case 'bots.get':
        return json(this.bot());
      case 'bots.ask':
        return this.ask(bodyOf<AskInput>(init.body));
      case 'sessions.create': {
        const { user, ttlSeconds = 3_600 } = bodyOf<SessionInput>(init.body);
        if (!user?.id) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'user.id is missing.', { param: 'user.id' });
        return json({ ...this.parts.openSession(user, ttlSeconds * 1000), botId: config.bot.id, userId: user.id });
      }
      case 'sessions.revoke':
        if (!this.parts.closeSessions((session) => session.id === at('sessionId'))) throw missing('session_not_found', 'session');
        return json({ ok: true });
      case 'sessions.revokeUser':
        return json({ revoked: this.parts.closeSessions((session) => session.owner === `user:${at('userId')}`) });
      case 'conversations.list':
        return json(page(this.asked(query).map((item) => talks.view(item)), url));
      case 'conversations.export':
        return this.export(this.asked(query));
      case 'conversations.get':
        return json(talks.view(talk()));
      case 'conversations.update':
        return talks.move(talk(), bodyOf<{ status: ConversationStatus }>(init.body).status), json(talks.view(talk()));
      case 'conversations.delete':
        return talks.remove(talk()), json({ ok: true });
      case 'conversations.messages':
        return json(page(query.get('order') === 'desc' ? [...talk().messages].reverse() : talk().messages, url));
      case 'conversations.reply': {
        const { text, author = 'Demo' } = bodyOf<ReplyInput>(init.body);
        talks.move(talk(), 'handoff');
        return json(this.deliver(talk(), talks.add(talk(), { role: 'agent', author, text })));
      }
      case 'conversations.listen':
        return this.listen(talk(), query.get('after'), init.signal);
      case 'contacts.delete':
        return json(this.forget(at('contactId'), query.get('tickets') === 'true'));
      case 'storage.get':
        return json(this.kept());
      case 'storage.update': {
        const change = Object.entries(bodyOf<BotStorageUpdate>(init.body)).filter(([key]) => key in this.storage);
        this.storage = { ...this.storage, ...Object.fromEntries(change) };
        return json(this.kept());
      }
      case 'whatsapp.send':
        return this.send(bodyOf<WhatsAppInput>(init.body));
      case 'slack.post':
        return this.post(bodyOf<NoticeInput>(init.body));
      case 'slack.update':
        return this.repost(at('noticeId'), bodyOf<NoticeUpdate>(init.body));
      case 'tickets.list':
        return json(page([...this.tickets.values()].map((item) => item.ticket).filter((item) => (!query.get('status') || item.status === query.get('status')) && (!query.get('reference') || item.reference === query.get('reference'))).reverse(), url));
      case 'tickets.create':
        return json(this.create(bodyOf<TicketInput>(init.body)));
      case 'tickets.get':
        return json(this.ticket(at('ticketId')).ticket);
      case 'tickets.update':
        return json(this.changeTicket(at('ticketId'), bodyOf<TicketUpdate>(init.body), 'api', 'Demo'));
      case 'tickets.entries':
        return json(page(query.get('order') === 'desc' ? [...this.ticket(at('ticketId')).entries].reverse() : this.ticket(at('ticketId')).entries, url));
      case 'tickets.comment': {
        const { text, author = 'Demo' } = bodyOf<TicketCommentInput>(init.body);
        return json(this.write(at('ticketId'), { kind: 'comment', source: 'api', author, text }));
      }
      case 'meetings.list':
        return json(page([...this.meetings.values()].map((item) => item.meeting).filter((item) => !query.get('status') || item.status === query.get('status')).reverse(), url));
      case 'meetings.create':
        return json(this.join(bodyOf<MeetingInput>(init.body)));
      case 'meetings.get':
        return json(this.meeting(at('meetingId')));
      case 'meetings.leave':
        return this.end(at('meetingId')), json(this.meeting(at('meetingId')).meeting);
      case 'meetings.report':
        return this.report(at('meetingId')), json(this.meeting(at('meetingId')));
      case 'meetings.item': {
        const known = this.meeting(at('meetingId'));
        if (!known.items.some((item) => item.id === at('itemId'))) throw missing('action_item_not_found', 'action item');
        const { done } = bodyOf<{ done: boolean }>(init.body);
        const items = known.items.map((item) => (item.id === at('itemId') ? { ...item, done } : item));
        this.meet({ ...known, items }, { openItems: items.filter((item) => !item.done).length });
        return json({ ok: true });
      }
      case 'events.list': {
        const after = query.get('after');
        const cursor = String(this.events.at(-1)?.id ?? 0);
        if (after === null) return json({ items: [], cursor, more: false });
        const items = this.since(after, query);
        const some = items.slice(0, Number(query.get('limit') ?? 100));
        return json({ items: some, cursor: some.at(-1)?.id ?? after, more: some.length < items.length });
      }
      case 'events.listen': {
        let stop: () => void = () => undefined;
        const first = query.get('after') === null ? [] : this.since(query.get('after') as string, query);
        return streamed<BotEvent>(
          (emit) => {
            stop = this.watch((event) => wants(query)(event) && emit(event));
            return untilLeft(init.signal);
          },
          first,
          () => stop(),
        );
      }
    }
  }

  private bot(): Bot {
    const { bot, language } = this.parts.config;
    const channel = (type: keyof typeof CAN, label: string) => ({ id: `ch_${type}`, type, label, enabled: true, status: 'connected' as const, can: CAN[type] });
    return { ...bot, audience: 'external', enabled: true, language, channels: [channel('web', 'acme.example.com'), channel('whatsapp', '+31 20 555 0100'), channel('slack', 'Acme'), channel('meet', 'Google Meet')] };
  }

  private talk(id: string): Talk {
    const talk = this.parts.talks.get(id);
    if (!talk) throw missing('conversation_not_found', 'conversation');
    return talk;
  }

  private asked(query: URLSearchParams): Talk[] {
    const [channel, status, contact, search, from, to] = ['channel', 'status', 'contact', 'search', 'from', 'to'].map((name) => query.get(name));
    return this.parts.talks.where(({ channel: on, conversation, contact: { id }, messages }) => (!channel || on === channel) && (!status || conversation.status === status) && (!contact || id === contact || id === digits(contact)) && (!search || messages.some((message) => message.text.toLowerCase().includes(search.toLowerCase()))) && (!from || conversation.lastMessageAt >= from) && (!to || conversation.createdAt < to));
  }

  private async ask({ question, history = [], stream }: AskInput): Promise<Response> {
    if (!question?.trim()) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'question is missing.', { param: 'question' });
    const { think, word } = this.parts.pace;
    const began = Date.now();
    const { text, handOff, reads } = await this.parts.reply({ text: question, before: history.filter((turn) => turn.role === 'user').length });
    const answer = (): Answer => ({ text, handedOff: Boolean(handOff), handoffReason: handOff ? 'asked' : null, sources: [], usage: { model: null, inputTokens: 0, outputTokens: 0, milliseconds: Date.now() - began } });
    if (!stream) return await wait(think), json(answer());
    return streamed<AskEvent>(async (emit) => {
      emit({ type: 'activity', activity: 'thinking' });
      await wait(think);
      if (reads) {
        emit({ type: 'activity', activity: 'reading' });
        await wait(think);
      }
      for (const part of text.match(/\s*\S+/g) ?? []) {
        emit({ type: 'delta', text: part });
        await wait(word);
      }
      emit({ type: 'answer', answer: answer() });
    });
  }

  private export(rows: Talk[]): Response {
    return streamed<ExportEvent>(async (emit) => {
      await wait(0);
      for (const talk of rows) {
        emit({ type: 'conversation', conversation: this.parts.talks.view(talk) });
        emit({ type: 'messages', messages: talk.messages });
      }
      emit({ type: 'done', conversations: rows.length, messages: rows.reduce((all, talk) => all + talk.messages.length, 0) });
    });
  }

  private listen(talk: Talk, after: string | null, signal: AbortSignal | null | undefined): Response {
    const { talks } = this.parts;
    const missed = talk.messages.slice(after ? talk.messages.findIndex((message) => message.id === after) + 1 : 0);
    let heard: Parameters<Talk['listeners']['add']>[0] = () => undefined;
    return streamed<ConversationEvent>(
      (emit) => {
        heard = (event) => {
          if (event.type === 'conversation') emit({ type: 'conversation', conversation: talks.view(talk) });
          else if (event.type === 'message') emit(event);
        };
        talk.listeners.add(heard);
        return untilLeft(signal);
      },
      [{ type: 'conversation', conversation: talks.view(talk) }, ...missed.map((message): ConversationEvent => ({ type: 'message', message }))],
      () => void talk.listeners.delete(heard),
    );
  }

  private forget(contact: string, tickets: boolean) {
    const rows = this.parts.talks.where((talk) => talk.contact.id === contact || talk.contact.id === digits(contact));
    const ids = new Set(rows.map((talk) => talk.conversation.id));
    const opened = tickets ? [...this.tickets.values()].filter(({ ticket }) => ticket.conversationId && ids.has(ticket.conversationId)) : [];
    opened.forEach(({ ticket }) => this.tickets.delete(ticket.id));
    rows.forEach((talk) => this.parts.talks.remove(talk));
    return { ok: true, conversations: rows.length, tickets: opened.length };
  }

  private kept(): BotStorage {
    const rows = this.parts.talks.where();
    return { ...this.storage, held: { conversations: rows.length, messages: rows.reduce((all, talk) => all + talk.messages.length, 0), estimated: false, oldestAt: rows.map((talk) => talk.conversation.createdAt).sort()[0] ?? null } };
  }

  private send({ to, name = '', message, ignoreWindow }: WhatsAppInput): Response {
    const { talks, config } = this.parts;
    const number = digits(to ?? '');
    if (number.length < 7) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'to must be a phone number with its country code.', { param: 'to' });
    if (!message?.type) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'message is missing.', { param: 'message' });
    const known = talks.where((talk) => talk.channel === 'whatsapp' && talk.contact.id === number)[0];
    const wrote = known?.messages.filter((item) => item.role === 'user').at(-1);
    const closes = wrote ? Date.parse(wrote.createdAt) + DAY_MS : 0;
    if (message.type !== 'template' && !ignoreWindow && closes < Date.now()) throw new Refusal(409, 'conflict', 'whatsapp_window_closed', 'This person has not written in the last 24 hours, so WhatsApp only takes an approved template.');
    const text = wordsOf(message);
    const talk = known ?? talks.begin({ owner: `whatsapp:${number}`, channel: 'whatsapp', contact: { id: number, name }, title: text });
    const sent = talks.add(talk, { role: 'assistant', author: config.bot.name, text });
    this.contents.set(sent.id, message);
    return json({ message: this.deliver(talk, sent), conversationId: talk.conversation.id, providerId: `wamid.${newId()}`, windowClosesAt: closes > Date.now() ? new Date(closes).toISOString() : null });
  }

  private deliver<M extends { id: string }>(talk: Talk, message: M): M {
    if (talk.channel !== 'whatsapp') return message;
    const { talks, pace } = this.parts;
    talks.change(talk, message.id, { delivery: 'sent' });
    later(pace.think, () => talks.change(talk, message.id, { delivery: 'delivered' }));
    later(pace.think * 3, () => talks.change(talk, message.id, { delivery: 'read' }));
    return { ...message, delivery: 'sent' };
  }

  private async answerIn(talk: Talk, text: string): Promise<void> {
    const { talks, config, pace } = this.parts;
    const { text: said, handOff } = await this.parts.reply({ text, before: talk.messages.filter((message) => message.role === 'user').length - 1 });
    await wait(pace.think * 1.5);
    if (talk.conversation.status !== 'open') return;
    this.deliver(talk, talks.add(talk, { role: 'assistant', author: config.bot.name, text: said }));
    if (handOff) talks.move(talk, 'handoff');
  }

  private post(content: NoticeInput): Response {
    if (!content.text && !content.title && !content.fields?.length) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'A notice needs a title, a text or fields.');
    const ts = (Date.now() / 1000 + this.notices.length / 1e6).toFixed(6);
    const room = content.room ?? 'C0OPS';
    const notice: Notice = { id: `${room}:${ts}`, room, ts };
    this.notices.push({ notice, content, edited: false, at: this.parts.talks.now() });
    return json(notice);
  }

  private repost(id: string, change: NoticeUpdate): Response {
    const at = this.notices.findIndex(({ notice }) => notice.id === id);
    const known = this.notices[at] ?? { notice: { id, room: id.split(':')[0] ?? '', ts: id.split(':')[1] ?? '' }, content: {}, edited: true, at: this.parts.talks.now() };
    const { room, replyTo } = known.content;
    const next: PostedNotice = { ...known, content: { ...change, ...(room ? { room } : {}), ...(replyTo ? { replyTo } : {}) }, edited: true };
    if (at === -1) this.notices.push(next);
    else this.notices[at] = next;
    return json(next.notice);
  }

  private ticket(id: string): OpenTicket {
    const known = this.tickets.get(id);
    if (!known) throw missing('ticket_not_found', 'ticket');
    return known;
  }

  private create(input: TicketInput): Ticket {
    if (!input.title?.trim()) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'title is missing.', { param: 'title' });
    if (input.reference && [...this.tickets.values()].some(({ ticket }) => ticket.reference === input.reference)) throw new Refusal(409, 'conflict', 'reference_taken', `There is already a ticket with the reference ${input.reference}.`);
    const { ticket } = this.open(input);
    this.happened({ type: 'ticket.created', ticket });
    return ticket;
  }

  private open(input: TicketInput, { id = `t_${newId()}`, number = 17 + this.tickets.size, at = this.parts.talks.now() }: { id?: string; number?: number; at?: string } = {}): OpenTicket {
    const { requester } = input;
    const ticket: Ticket = { id, botId: this.parts.config.bot.id, number, title: input.title, body: input.body ?? '', status: 'open', priority: input.priority ?? 'normal', assignee: '', requester: requester ? { id: requester.id ?? '', name: requester.name ?? '', email: requester.email ?? '' } : null, fields: (input.fields ?? []).map((field) => ({ ...field })), labels: [...(input.labels ?? [])], reference: input.reference ?? null, conversationId: input.conversationId ?? null, room: input.room ?? 'C0OPS', createdAt: at, updatedAt: at, resolvedAt: null };
    const opened = { ticket, entries: [] };
    this.tickets.set(id, opened);
    return opened;
  }

  private write(ticketId: string, said: Omit<TicketEntry, 'id' | 'createdAt'>): TicketEntry {
    const known = this.ticket(ticketId);
    const entry: TicketEntry = { id: `e_${newId()}`, createdAt: this.parts.talks.now(), ...said };
    known.entries.push(entry);
    this.happened({ type: 'ticket.commented', ticket: known.ticket, entry });
    return entry;
  }

  private changeTicket(id: string, { labels, ...change }: TicketUpdate, source: TicketEntry['source'], author: string): Ticket {
    const known = this.ticket(id);
    const now = this.parts.talks.now();
    const isMoved = change.status !== undefined && change.status !== known.ticket.status;
    known.ticket = { ...known.ticket, ...change, ...(labels ? { labels: [...labels] } : {}), updatedAt: now, ...(isMoved ? { resolvedAt: change.status === 'resolved' ? now : null } : {}) };
    if (isMoved) known.entries.push({ id: `e_${newId()}`, kind: 'status', source, author, text: change.status as string, createdAt: now });
    this.happened({ type: 'ticket.updated', ticket: known.ticket });
    return known.ticket;
  }

  private meeting(id: string): MeetingDetail {
    const known = this.meetings.get(id);
    if (!known) throw missing('meeting_not_found', 'meeting');
    return known;
  }

  private meet(detail: MeetingDetail, change: Partial<Meeting>): void {
    const meeting = { ...detail.meeting, ...change };
    this.meetings.set(meeting.id, { ...detail, meeting });
    this.happened({ type: 'meeting.updated', meeting });
  }

  private join({ url, title, mode = 'notes', joinAt }: MeetingInput): Meeting {
    if (!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/.test(url ?? '')) throw new Refusal(400, 'invalid_request', 'invalid_parameter', 'url must be the address of a Google Meet call, such as https://meet.google.com/abc-defg-hij.', { param: 'url' });
    const isPlanned = joinAt !== undefined && Date.parse(joinAt) > Date.now();
    const id = `g_${newId()}`;
    const { think } = this.parts.pace;
    const meeting: Meeting = { id, botId: this.parts.config.bot.id, title: title ?? this.words.meeting.title, url, status: isPlanned ? 'scheduled' : 'joining', mode, joinAt: joinAt ?? null, startedAt: null, endedAt: null, answers: 0, report: 'none', openItems: 0, error: null, createdAt: this.parts.talks.now() };
    this.meet({ meeting, transcript: [], report: null, items: [] }, {});
    if (!isPlanned) later(think * 2, () => this.attend(id));
    return meeting;
  }

  private attend(id: string): void {
    const known = this.meeting(id);
    if (known.meeting.status !== 'joining') return;
    this.meet(known, { status: 'in_call', startedAt: this.parts.talks.now() });
    const { think } = this.parts.pace;
    this.words.meeting.talk.forEach(([speaker, text], index) =>
      later(think * 2 * (index + 1), () => {
        const now = this.meeting(id);
        if (now.meeting.status !== 'in_call') return;
        this.meet({ ...now, transcript: [...now.transcript, { id: `l_${newId()}`, kind: 'speech', speaker, text, at: this.parts.talks.now() }] }, {});
      }),
    );
    later(think * 2 * (this.words.meeting.talk.length + 2), () => this.meeting(id).meeting.status === 'in_call' && this.end(id));
  }

  private end(id: string): void {
    const known = this.meeting(id);
    if (known.meeting.status === 'ended') return;
    const wasThere = known.transcript.length > 0;
    this.meet(known, { status: 'ended', endedAt: this.parts.talks.now(), report: wasThere ? 'pending' : 'none' });
    if (wasThere) later(this.parts.pace.think * 2, () => this.report(id));
  }

  private report(id: string): void {
    const { report, items } = this.words.meeting;
    const known = this.meeting(id);
    if (!known.transcript.length) throw new Refusal(409, 'conflict', 'meeting_conflict', 'Nothing was said in this meeting yet.');
    this.meet({ ...known, report: { ...report, writtenAt: this.parts.talks.now() }, items: known.items.length ? known.items : items.map((item) => ({ ...item, done: false })) }, { report: 'ready', openItems: known.items.length ? known.items.filter((item) => !item.done).length : items.length });
  }

  private since(after: string, query: URLSearchParams): BotEvent[] {
    return this.events.filter((event) => Number(event.id) > Number(after)).filter(wants(query));
  }

  private happened(what: Happening): void {
    if (!this.isOpen) return;
    const event = { id: String(this.events.length ? Number(this.events.at(-1)?.id) + 1 : 1), botId: this.parts.config.bot.id, createdAt: this.parts.talks.now(), ...what };
    this.events.push(event);
    for (const listener of [...this.listeners]) listener(event);
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function wants(query: URLSearchParams): (event: BotEvent) => boolean {
  const types = query.get('types')?.split(',').filter(Boolean);
  const bot = query.get('bot');
  return (event) => (!types?.length || types.includes(event.type)) && (!bot || event.botId === bot);
}

type RouteId = keyof typeof SERVER_ROUTES;

const PATTERNS = Object.entries(SERVER_ROUTES)
  .map(([name, { method, path }]) => ({ name: name as RouteId, method, names: [...path.matchAll(/\{(\w+)\}/g)].map((part) => part[1] as string), pattern: new RegExp(`^${path.replace(/\{\w+\}/g, '([^/]+)')}$`) }))
  .sort((a, b) => a.names.length - b.names.length);

function match(method: string, path: string): { name: RouteId; params: Record<string, string> } | null {
  for (const route of PATTERNS) {
    const found = route.method === method ? route.pattern.exec(path) : null;
    if (found) return { name: route.name, params: Object.fromEntries(route.names.map((name, index) => [name, decodeURIComponent(found[index + 1] ?? '')])) };
  }
  return null;
}
