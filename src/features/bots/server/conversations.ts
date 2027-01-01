import type { ApiRoutes, Conversation, ConversationEvent, ConversationStatus, Message, ReplyInput } from '../../../core/api/types';
import { WizmoniApiError, WizmoniConnectionError } from '../../../core/errors';
import { follow } from '../../../core/follow';
import type { CallOptions, OnceOptions } from '../../../core/http';
import { Listing } from '../../../core/listing';
import type { ServerApi } from './api';
import { moment, sending } from './api';

export interface ConversationPeriod {
  /** Only conversations in which something was said at this moment or later. */
  from?: string | Date;
  /** Only conversations that began before this moment. */
  to?: string | Date;
}

export type ConversationQuery = Omit<ApiRoutes['conversations.list']['query'], 'cursor' | 'from' | 'to'> & ConversationPeriod;
export type ExportQuery = Omit<ConversationQuery, 'limit'>;
export type MessageQuery = Omit<ApiRoutes['conversations.messages']['query'], 'cursor'>;

export interface FollowInput {
  /** The id of the last message you have; what came after it is told first. */
  after?: string;
  signal?: AbortSignal;
  /** Called when the line broke and is about to be opened again. */
  onRetry?: (error: unknown, waitMs: number) => void;
}

export interface ExportedConversation {
  conversation: Conversation;
  /** Every message, oldest first. */
  messages: Message[];
}

const asked = <T extends ConversationPeriod>({ from, to, ...rest }: T) => ({ ...rest, from: moment(from), to: moment(to) });

/** Conversations of a bot on every channel. */
export class Conversations {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
  ) {}

  list(query: ConversationQuery & CallOptions = {}): Listing<Conversation> {
    const { sent, rest } = sending(query);
    return new Listing((cursor) => this.api.call('conversations.list', { params: { botId: this.botId }, query: { ...asked(rest), cursor }, ...sent }));
  }

  /**
   * Whole conversations with their messages, one after the other. They are read as fast as you take them, so many of them need little memory.
   * When it breaks off it throws, so a part is never taken for all of it.
   */
  async *export(query: ExportQuery & CallOptions = {}): AsyncGenerator<ExportedConversation, void, undefined> {
    const { sent, rest } = sending(query);
    let open: ExportedConversation | null = null;
    for await (const { data } of this.api.stream('conversations.export', { params: { botId: this.botId }, query: asked(rest), ...sent })) {
      if (data.type === 'error') throw new WizmoniApiError({ status: 502, ...data.error });
      if (data.type === 'messages') {
        open?.messages.push(...data.messages);
        continue;
      }
      if (open) yield open;
      if (data.type === 'done') return;
      open = { conversation: data.conversation, messages: [] };
    }
    throw new WizmoniConnectionError('The export broke off before its end. Start it again.');
  }

  get(conversationId: string, options: CallOptions = {}): Promise<Conversation> {
    return this.api.call('conversations.get', { params: this.at(conversationId), ...options });
  }

  messages(conversationId: string, query: MessageQuery & CallOptions = {}): Listing<Message> {
    const { sent, rest } = sending(query);
    return new Listing((cursor) => this.api.call('conversations.messages', { params: this.at(conversationId), query: { ...rest, cursor }, ...sent }));
  }

  /** Answers as a person of the team, on the channel the conversation is on. */
  reply(conversationId: string, reply: string | ReplyInput, options: OnceOptions = {}): Promise<Message> {
    return this.api.call('conversations.reply', { params: this.at(conversationId), body: typeof reply === 'string' ? { text: reply } : reply, ...options });
  }

  /** The bot stops answering and leaves the conversation to a person. */
  handOver(conversationId: string, options: CallOptions = {}): Promise<Conversation> {
    return this.move(conversationId, 'handoff', options);
  }

  /** The bot answers again. */
  reopen(conversationId: string, options: CallOptions = {}): Promise<Conversation> {
    return this.move(conversationId, 'open', options);
  }

  close(conversationId: string, options: CallOptions = {}): Promise<Conversation> {
    return this.move(conversationId, 'closed', options);
  }

  /** Deletes the conversation and its messages for good. */
  async delete(conversationId: string, options: CallOptions = {}): Promise<void> {
    await this.api.call('conversations.delete', { params: this.at(conversationId), ...options });
  }

  /** What happens in a conversation, as it happens. Connects again by itself and misses nothing in between. */
  async *follow(conversationId: string, { after, signal, onRetry }: FollowInput = {}): AsyncGenerator<ConversationEvent, void, undefined> {
    const stop = new AbortController();
    const abort = () => stop.abort();
    if (signal?.aborted) return;
    signal?.addEventListener('abort', abort, { once: true });
    let last = after;
    try {
      const open = () => this.api.stream('conversations.listen', { params: this.at(conversationId), query: { after: last }, signal: stop.signal });
      for await (const { data } of follow(open, { signal: stop.signal, onRetry })) {
        if (data.type === 'message') last = data.message.id;
        yield data;
      }
    } finally {
      signal?.removeEventListener('abort', abort);
      stop.abort();
    }
  }

  private at(conversationId: string) {
    return { botId: this.botId, conversationId };
  }

  private move(conversationId: string, status: ConversationStatus, options: CallOptions): Promise<Conversation> {
    return this.api.call('conversations.update', { params: this.at(conversationId), body: { status }, ...options });
  }
}
