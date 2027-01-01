import type { Conversation, WhatsAppContent, WhatsAppInput, WhatsAppSent } from '../../../core/api/types';
import type { CallOptions, OnceOptions } from '../../../core/http';
import type { Listing } from '../../../core/listing';
import type { ServerApi } from './api';
import { sending } from './api';
import type { ConversationQuery, Conversations } from './conversations';

export type WhatsAppOptions = Omit<WhatsAppInput, 'to' | 'message'> & OnceOptions;

/** Messages the bot sends on WhatsApp, and the conversations people have with it there. */
export class WhatsApp {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
    private readonly talks: Conversations,
  ) {}

  /**
   * Sends a message to a number with its country code. Words alone are a text message.
   * More than 24 hours after the person last wrote, WhatsApp takes only templates.
   */
  send(to: string, message: string | WhatsAppContent, options: WhatsAppOptions = {}): Promise<WhatsAppSent> {
    const { sent, rest } = sending(options);
    return this.api.call('whatsapp.send', { params: { botId: this.botId }, body: { ...rest, to, message: typeof message === 'string' ? { type: 'text', text: message } : message }, ...sent });
  }

  conversations(query: Omit<ConversationQuery, 'channel'> & CallOptions = {}): Listing<Conversation> {
    return this.talks.list({ ...query, channel: 'whatsapp' });
  }

  /** The latest conversation with a number, or null when there is none. */
  async conversationWith(number: string, options: CallOptions = {}): Promise<Conversation | null> {
    const { items } = await this.conversations({ contact: number.replace(/\D/g, ''), limit: 1, ...options });
    return items[0] ?? null;
  }
}
