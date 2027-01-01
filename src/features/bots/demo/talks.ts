import type { ChannelType, ChatConversation, ChatEvent, Conversation, ConversationStatus, Message } from '../../../core/api/types';
import { newId } from '../../../core/id';

export interface Talk {
  owner: string;
  channel: ChannelType;
  contact: Conversation['contact'];
  conversation: ChatConversation;
  messages: Message[];
  /** Which message came with which id, so that nothing is answered twice. */
  sent: Map<string, string>;
  listeners: Set<(event: ChatEvent) => void>;
}

export type TalkChange = { type: 'message.created' | 'message.updated'; talk: Talk; message: Message } | { type: 'conversation.updated' | 'conversation.deleted'; talk: Talk };

export type NewTalk = Pick<Talk, 'owner' | 'channel' | 'contact'> & { id?: string; title: string; at?: string };

/** The conversations of the demo, whoever has them and wherever they are. */
export class Talks {
  private readonly kept = new Map<string, Talk>();
  private at = 0;

  constructor(
    private readonly botId: string,
    private readonly changed: (change: TalkChange) => void,
  ) {}

  /** Never the same moment twice, so that everything keeps its order. */
  now(): string {
    this.at = Math.max(Date.now(), this.at + 1);
    return new Date(this.at).toISOString();
  }

  get(id: string): Talk | undefined {
    return this.kept.get(id);
  }

  /** The one something was said in last comes first. */
  where(fits: (talk: Talk) => boolean = () => true): Talk[] {
    return [...this.kept.values()].filter(fits).sort((a, b) => b.conversation.lastMessageAt.localeCompare(a.conversation.lastMessageAt));
  }

  begin({ id = `c_${newId()}`, title, at = this.now(), owner, channel, contact }: NewTalk): Talk {
    const talk: Talk = { owner, channel, contact, conversation: { id, status: 'open', title: title.slice(0, 80), messageCount: 0, answering: false, createdAt: at, lastMessageAt: at }, messages: [], sent: new Map(), listeners: new Set() };
    this.kept.set(id, talk);
    return talk;
  }

  add(talk: Talk, said: Pick<Message, 'role' | 'text'> & Partial<Message>): Message {
    const message: Message = { id: `m_${newId()}`, conversationId: talk.conversation.id, author: '', event: null, files: [], delivery: null, rating: null, createdAt: said.createdAt ?? this.now(), ...said };
    talk.messages.push(message);
    talk.conversation = { ...talk.conversation, messageCount: talk.messages.length, lastMessageAt: message.createdAt };
    this.tell(talk, { type: 'conversation', conversation: talk.conversation });
    this.tell(talk, { type: 'message', message });
    this.changed({ type: 'message.created', talk, message });
    return message;
  }

  change(talk: Talk, messageId: string, changes: Partial<Message>): Message | null {
    const at = talk.messages.findIndex((message) => message.id === messageId);
    const known = talk.messages[at];
    if (!known) return null;
    const message = { ...known, ...changes };
    talk.messages[at] = message;
    this.tell(talk, { type: 'message', message });
    this.changed({ type: 'message.updated', talk, message });
    return message;
  }

  move(talk: Talk, status: ConversationStatus): void {
    if (talk.conversation.status === status) return;
    talk.conversation = { ...talk.conversation, status };
    this.changed({ type: 'conversation.updated', talk });
    this.add(talk, { role: 'event', event: status === 'open' ? 'reopened' : status, text: '' });
  }

  remove(talk: Talk): void {
    this.kept.delete(talk.conversation.id);
    this.changed({ type: 'conversation.deleted', talk });
  }

  /** The conversation as the API of a server gives it. */
  view({ conversation: { answering: _, ...conversation }, channel, contact }: Talk): Conversation {
    return { ...conversation, botId: this.botId, channel, contact };
  }

  private tell(talk: Talk, event: ChatEvent): void {
    for (const listener of [...talk.listeners]) listener(event);
  }
}
