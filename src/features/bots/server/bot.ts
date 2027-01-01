import type { Answer, Bot, ChannelAbility, ChannelType } from '../../../core/api/types';
import type { CallOptions } from '../../../core/http';
import type { AnswerStream, AskDetails, AskOptions, AskStreamOptions, Turn } from './answers';
import { Talk, ask, askStream } from './answers';
import type { ServerApi } from './api';
import { Contacts } from './contacts';
import { Conversations } from './conversations';
import { Meet } from './meet';
import { Sessions } from './sessions';
import { Slack } from './slack';
import { StorageSettings } from './storage';
import { Tickets } from './tickets';
import { WhatsApp } from './whatsapp';

/** One bot, and everything your code can do with it. */
export class BotHandle {
  /** Conversations on every channel. */
  readonly conversations: Conversations;
  /** The people the bot talks to. */
  readonly contacts: Contacts;
  /** How conversations are kept. */
  readonly storage: StorageSettings;
  /** Chats on your site for people you have signed in. */
  readonly sessions: Sessions;
  readonly whatsapp: WhatsApp;
  readonly slack: Slack;
  readonly tickets: Tickets;
  readonly meet: Meet;

  constructor(
    private readonly api: ServerApi,
    readonly id: string,
    publishableKey?: string,
  ) {
    this.conversations = new Conversations(api, id);
    this.contacts = new Contacts(api, id);
    this.storage = new StorageSettings(api, id);
    this.sessions = new Sessions(api, id, publishableKey);
    this.whatsapp = new WhatsApp(api, id, this.conversations);
    this.slack = new Slack(api, id);
    this.tickets = new Tickets(api, id);
    this.meet = new Meet(api, id);
  }

  get(options: CallOptions = {}): Promise<Bot> {
    return this.api.call('bots.get', { params: { botId: this.id }, ...options });
  }

  /** Whether the bot has this channel, switched on, and can do this there. */
  async can(channel: ChannelType, ability?: ChannelAbility, options: CallOptions = {}): Promise<boolean> {
    const { enabled, channels } = await this.get(options);
    return enabled && channels.some((item) => item.type === channel && item.enabled && (!ability || item.can.includes(ability)));
  }

  /** Asks a question and waits for the whole answer. */
  ask(question: string, options?: AskOptions): Promise<Answer> {
    return ask(this.api, this.id, question, options);
  }

  /** Asks a question and gives the answer while it is written. */
  stream(question: string, options?: AskStreamOptions): AnswerStream {
    return askStream(this.api, this.id, question, options);
  }

  /** Questions that follow one another, with what was said before. */
  talk(details?: Omit<AskDetails, 'history'> & { history?: readonly Turn[] }): Talk {
    return new Talk(this.api, this.id, details);
  }
}
