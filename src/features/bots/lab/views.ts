import type { AskEvent, BotEvent, NoticeInput, Ticket } from '../../../core/api/types';
import { addStyle, el } from '../../../core/lab/pages';
import type { Call, Showing } from '../../../core/lab/protocol';
import type { DemoDesk } from '../demo/desk';
import type { Talk } from '../demo/talks';
import { mayFocus } from '../widget/view/dom';
import { oneLine } from '../widget/view/launcher';
import { MarkdownView } from '../widget/view/markdown';
import css from './views.css';
import type { LabWords } from './words';

export interface Around {
  root: HTMLElement;
  desk: DemoDesk;
  talks: () => Talk[];
  words: LabWords;
  language: string;
  bot: string;
}

/** What a call does, drawn the way the people see it who are at the other end. */
export abstract class View {
  private readonly stop: () => void;
  private isDue = false;
  private follows = true;

  constructor(protected readonly around: Around) {
    addStyle('lab-views', css);
    this.stop = around.desk.watch((event) => this.happened(event));
  }

  /** How it is to look from now on. */
  show(_showing: Showing): void {}

  /** A call began. */
  before(_call: Call): void {}

  /** A part of what a call gives. */
  during(_call: Call, _item: unknown): void {}

  /** What a call gave. */
  after(_call: Call, _value: unknown): void {
    this.follows = true;
    this.redraw();
  }

  act(_act: string): void {}

  end(): void {
    this.stop();
    this.around.root.remove();
  }

  protected happened(event: BotEvent): void {
    this.follows ||= event.type !== 'message.updated';
    this.redraw();
  }

  /** Draws once for everything that changed in the same moment, and leaves what somebody is writing or reading. */
  redraw(): void {
    if (this.isDue) return;
    this.isDue = true;
    queueMicrotask(() => {
      this.isDue = false;
      const { root } = this.around;
      const fields = [...root.querySelectorAll<HTMLInputElement>('input[name]')].map(({ name, value }) => [name, value] as const);
      const focus = root.contains(document.activeElement) ? (document.activeElement as HTMLInputElement).name : '';
      const places = [...root.querySelectorAll('[data-end]')].map((list) => (this.follows || list.scrollTop + list.clientHeight > list.scrollHeight - 8 ? null : list.scrollTop));
      this.follows = false;
      root.replaceChildren(...this.draw());
      for (const [name, value] of fields) {
        const field = root.querySelector<HTMLInputElement>(`input[name="${name}"]`);
        if (!field) continue;
        field.value = value;
        if (name === focus && mayFocus()) field.focus();
      }
      root.querySelectorAll('[data-end]').forEach((list, index) => (list.scrollTop = places[index] ?? list.scrollHeight));
    });
  }

  protected abstract draw(): Node[];

  protected time(at: string): string {
    return new Date(at).toLocaleTimeString(this.around.language, { hour: '2-digit', minute: '2-digit' });
  }

  protected written(text: string, name = 'said'): HTMLElement {
    const view = new MarkdownView(el('div', { class: name }));
    view.write(text);
    return view.element;
  }

  protected field(name: string, label: string, send: (text: string) => void): HTMLElement {
    const input = el('input', { name, placeholder: label, 'aria-label': label, autocomplete: 'off' });
    return el(
      'form',
      {
        class: 'write',
        onsubmit: (event: Event) => {
          event.preventDefault();
          const text = input.value.trim();
          if (!text) return;
          input.value = '';
          send(text);
        },
      },
      input,
      el('button', { 'aria-label': this.around.words.phone.send }, '↑'),
    );
  }
}

const initials = (name: string) => name.split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || '?';
const empty = (text: string) => el('p', { class: 'nothing' }, text);

/** The Slack channel of the team. */
export class SlackView extends View {
  protected draw(): Node[] {
    const { desk, words } = this.around;
    const cards = [...desk.notices.map(({ content, at, edited, notice }) => ({ at, under: content.replyTo ?? '', id: notice.id, node: this.notice(content, at, edited) })), ...[...desk.tickets.values()].map(({ ticket }) => ({ at: ticket.createdAt, under: '', id: ticket.id, node: this.ticket(ticket) }))].sort((a, b) => a.at.localeCompare(b.at));
    const known = new Set(cards.map((card) => card.id));
    const nodes = cards.filter(({ under }) => !known.has(under)).map(({ id, node }) => {
      const replies = cards.filter(({ under }) => under === id);
      if (replies.length) node.append(el('div', { class: 'thread' }, ...replies.map((reply) => reply.node)));
      return node;
    });
    return [el('h2', {}, words.slack.title), el('div', { class: 'channel' }, el('header', {}, el('b', {}, `# ${words.slack.room}`)), el('div', { class: 'lines', 'data-end': true }, ...(nodes.length ? nodes : [empty(words.slack.empty)])))];
  }

  private post(at: string, edited: boolean, ...content: Node[]): HTMLElement {
    const { bot, words } = this.around;
    return el('div', { class: 'post' }, el('i', {}, initials(bot)), el('div', {}, el('p', { class: 'by' }, el('b', {}, bot), el('small', {}, this.time(at), edited ? ` · ${words.slack.edited}` : '')), ...content));
  }

  private facts(fields: readonly { label: string; value: string }[] = []): HTMLElement | null {
    return fields.length ? el('dl', {}, ...fields.map(({ label, value }) => el('div', {}, el('dt', {}, label), el('dd', {}, value)))) : null;
  }

  private notice({ title, text, tone = 'neutral', fields, links, footer }: NoticeInput, at: string, edited: boolean): HTMLElement {
    if (!title && !fields?.length && !links?.length) return this.post(at, edited, this.written(text ?? ''));
    return this.post(at, edited, el('div', { class: `card ${tone}` }, title ? el('b', {}, title) : null, text ? this.written(text) : null, this.facts(fields), links?.length ? el('p', { class: 'buttons' }, ...links.map(({ label }) => el('span', { class: 'button' }, label))) : null, footer ? el('small', {}, footer) : null));
  }

  private ticket(ticket: Ticket): HTMLElement {
    const { desk, words } = this.around;
    const { id, number, title, body, status, priority, assignee, requester, fields, labels } = ticket;
    const button = (label: string, to: Ticket['status']) => el('button', { type: 'button', class: 'button', onclick: () => desk.teamMoves(id, to) }, label);
    const facts = [...(requester?.name ? [{ label: words.slack.from, value: requester.name }] : []), ...(assignee ? [{ label: words.slack.assignee, value: assignee }] : []), ...fields];
    const card = el('div', { class: `card ${status === 'resolved' ? 'success' : priority === 'urgent' || priority === 'high' ? 'danger' : 'info'}` }, el('b', {}, `#${number} ${title}`), el('span', { class: `chip ${status}` }, words.slack.status[status] ?? status), body ? this.written(body) : null, this.facts(facts), labels.length ? el('p', { class: 'labels' }, ...labels.map((label) => el('span', {}, label))) : null, el('p', { class: 'buttons' }, status === 'open' ? button(words.slack.take, 'in_progress') : null, status === 'resolved' ? button(words.slack.reopen, 'open') : button(words.slack.resolve, 'resolved')));
    const said = desk.tickets.get(id)?.entries ?? [];
    const replies = said.map((entry) => el('div', { class: 'reply' }, el('b', {}, entry.author), el('small', {}, this.time(entry.createdAt)), entry.kind === 'status' ? el('em', {}, entry.text === 'in_progress' ? words.slack.taken : (words.slack.status[entry.text] ?? entry.text)) : this.written(entry.text)));
    return this.post(ticket.createdAt, false, card, el('div', { class: 'thread' }, ...replies, this.field(`ticket-${id}`, words.slack.reply, (text) => desk.teamComments(id, text))));
  }
}

/** The call the bot sits in, and what it writes down. */
export class MeetView extends View {
  private shown: string | null = null;

  override after(call: Call, value: unknown): void {
    if (call.path === 'meet.join') this.shown = (value as { id: string }).id;
    const { meeting } = (value ?? {}) as { meeting?: { id: string } };
    if (meeting) this.shown = meeting.id;
    this.redraw();
  }

  protected override happened(event: BotEvent): void {
    if (event.type === 'meeting.updated') this.shown = event.meeting.id;
    this.redraw();
  }

  protected draw(): Node[] {
    const { desk, words } = this.around;
    const detail = (this.shown ? desk.meetings.get(this.shown) : undefined) ?? [...desk.meetings.values()].at(-1);
    if (!detail) return [el('h2', {}, words.meet.title), empty(words.meet.empty)];
    const { meeting, transcript, report, items } = detail;
    const isOn = meeting.status === 'in_call';
    const part = (title: string, rows: readonly string[]) => (rows.length ? [el('h4', {}, title), el('ul', {}, ...rows.map((row) => el('li', {}, row)))] : []);
    const notes = report ? el('section', { class: 'notes' }, el('h3', {}, words.meet.notes), el('p', {}, report.summary), ...report.topics.flatMap(({ title, notes: said }) => part(title, said)), ...part(words.meet.decisions, report.decisions), ...part(words.meet.questions, report.openQuestions), ...(items.length ? [el('h4', {}, words.meet.items), el('ul', { class: 'items' }, ...items.map((item) => el('li', { class: item.done ? 'done' : '' }, `${item.done ? '☑' : '☐'} ${item.text}`, el('small', {}, [item.owner, item.due].filter(Boolean).join(' · ')))))] : [])) : meeting.report === 'pending' ? empty(words.meet.writing) : null;
    return [
      el('h2', {}, words.meet.title),
      el('div', { class: 'call' }, el('header', {}, el('b', {}, meeting.title), el('span', { class: `chip ${meeting.status}` }, words.meet.status[meeting.status] ?? meeting.status), isOn ? el('button', { type: 'button', class: 'button', onclick: () => desk.endCall(meeting.id) }, words.meet.leave) : null), el('div', { class: 'lines', 'data-end': true }, ...transcript.map(({ speaker, text, at }) => el('p', { class: 'line' }, el('i', {}, initials(speaker)), el('span', {}, el('b', {}, speaker), el('small', {}, this.time(at)), el('br'), text))), isOn ? el('p', { class: 'nothing' }, words.meet.listening) : null), notes),
    ];
  }
}

/** Every conversation of the bot, as the team sees them. */
export class InboxView extends View {
  private shown = 'c_order';

  override before({ path, args }: Call): void {
    if (path.startsWith('conversations.') && typeof args[0] === 'string') this.shown = args[0];
  }

  protected draw(): Node[] {
    const { desk, words, talks } = this.around;
    const rows = talks();
    const talk = rows.find((item) => item.conversation.id === this.shown) ?? rows[0];
    if (!talk) return [el('h2', {}, words.inbox.title), empty(words.inbox.empty)];
    const list = rows.map((item) => el('button', { type: 'button', class: item === talk ? 'on' : '', onclick: () => ((this.shown = item.conversation.id), this.redraw()) }, el('b', {}, item.contact.name || item.contact.id), el('small', {}, `${item.channel === 'web' ? 'Web' : 'WhatsApp'} · ${this.time(item.conversation.lastMessageAt)}`), el('span', {}, item.conversation.title)));
    const lines = talk.messages.map((message) => (message.role === 'event' ? el('p', { class: 'note' }, words.inbox.events[message.event ?? 'other'] ?? '') : el('div', { class: `bubble ${message.role === 'user' ? '' : 'own'} ${message.role}` }, message.author ? el('b', {}, message.author) : null, this.written(message.text), el('small', {}, this.time(message.createdAt)))));
    return [
      el('h2', {}, words.inbox.title),
      el('div', { class: 'inbox' }, el('nav', {}, ...list), el('section', {}, el('header', {}, el('b', {}, talk.contact.name || talk.contact.id), el('code', {}, talk.conversation.id), el('span', { class: `chip ${talk.conversation.status}` }, words.inbox.status[talk.conversation.status] ?? '')), el('div', { class: 'lines', 'data-end': true }, ...lines), this.field('person', words.inbox.write(talk.contact.name), (text) => desk.personWrites(talk.conversation.id, text)))),
    ];
  }
}

/** Questions of a server, and the answers it gets. */
export class AskView extends View {
  private readonly turns: { question: string; text: string; activity: string; handedOff: boolean; isDone: boolean }[] = [];

  override before({ path, args }: Call): void {
    if (path !== 'ask' && path !== 'stream') return;
    this.turns.push({ question: typeof args[0] === 'string' ? args[0] : '', text: '', activity: 'thinking', handedOff: false, isDone: false });
    this.redraw();
  }

  override during(call: Call, item: unknown): void {
    const turn = this.turns.at(-1);
    const event = item as AskEvent;
    if (!turn || call.path !== 'stream') return;
    if (event.type === 'activity') turn.activity = event.activity;
    else if (event.type === 'delta') turn.text += event.text;
    else if (event.type === 'answer') Object.assign(turn, { text: event.answer.text, handedOff: event.answer.handedOff, isDone: true });
    this.redraw();
  }

  override after(call: Call, value: unknown): void {
    const turn = this.turns.at(-1);
    if (turn && call.path === 'ask') Object.assign(turn, { text: (value as { text: string }).text, handedOff: (value as { handedOff: boolean }).handedOff, isDone: true });
    this.redraw();
  }

  protected draw(): Node[] {
    const { words } = this.around;
    const turns = this.turns.slice(-6).map((turn) => {
      const view = new MarkdownView(el('div', { class: 'answer' }));
      view.write(turn.text, !turn.isDone);
      return el('article', {}, el('small', {}, words.ask.you), el('h3', {}, turn.question), turn.text ? view.element : el('p', { class: 'nothing' }, words.ask.activity[turn.activity] ?? ''), turn.handedOff ? el('span', { class: 'chip handoff' }, words.ask.handedOff) : null);
    });
    return [el('h2', {}, words.ask.title), el('div', { class: 'answers', 'data-end': true }, ...(turns.length ? turns : [empty(words.ask.empty)]))];
  }
}

/** Everything that happens to the bot, and a few buttons that make it happen. */
export class EventsView extends View {
  private readonly seen: BotEvent[] = [];

  override during(_call: Call, item: unknown): void {
    this.seen.push(item as BotEvent);
    this.redraw();
  }

  override act(act: string): void {
    const { desk, words, talks } = this.around;
    const talk = talks().find((item) => item.channel === 'whatsapp');
    const ticket = [...desk.tickets.values()].at(-1)?.ticket;
    if ((act === 'whatsapp' || act === 'person') && talk) desk.personWrites(talk.conversation.id, act === 'person' ? words.sample.person : words.sample.whatsapp);
    if (act === 'ticket' && ticket) desk.teamComments(ticket.id, words.sample.ticket);
    if (act === 'resolve' && ticket) desk.teamMoves(ticket.id, ticket.status === 'resolved' ? 'open' : 'resolved');
    if (act === 'meeting') desk.sendToCall('https://meet.google.com/abc-defg-hij');
  }

  private about(event: BotEvent): string {
    if ('entry' in event) return `#${event.ticket.number} · ${event.entry.author}: ${event.entry.text}`;
    if ('message' in event) return `${event.message.author || event.message.role}: ${oneLine(event.message.text.split('\n')[0] ?? '') || event.message.event}${event.type === 'message.updated' && event.message.delivery ? ` (${event.message.delivery})` : ''}`;
    if ('conversation' in event) return `${event.conversation.contact.name || event.conversation.contact.id}: ${this.around.words.inbox.status[event.conversation.status] ?? ''}`;
    if ('ticket' in event) return `#${event.ticket.number} ${event.ticket.title}: ${this.around.words.slack.status[event.ticket.status] ?? ''}`;
    if ('meeting' in event) return `${event.meeting.title}: ${this.around.words.meet.status[event.meeting.status] ?? ''}`;
    return 'conversationId' in event ? event.conversationId : '';
  }

  protected draw(): Node[] {
    const { words } = this.around;
    return [
      el('h2', {}, words.events.title),
      el('p', { class: 'buttons' }, ...words.events.happen.map(([act, label]) => el('button', { type: 'button', class: 'button', onclick: () => this.act(act) }, label))),
      this.seen.length ? el('div', { class: 'feed', 'data-end': true }, ...this.seen.slice(-60).map((event) => el('p', {}, el('small', {}, this.time(event.createdAt)), el('code', {}, event.type), el('span', {}, this.about(event))))) : empty(words.events.empty),
    ];
  }
}
