/** Written by scripts/api-types.mjs from api/openapi.json. Run `npm run api:types` instead of editing it. */

export type ProblemType = 'invalid_request' | 'authentication' | 'permission' | 'not_found' | 'conflict' | 'rate_limit' | 'channel' | 'server';

export type ProblemCode = 'invalid_json' | 'invalid_parameter' | 'invalid_file' | 'key_missing' | 'key_invalid' | 'key_expired' | 'key_revoked' | 'session_missing' | 'session_invalid' | 'session_expired' | 'secret_key_in_browser' | 'origin_not_allowed' | 'network_not_allowed' | 'scope_missing' | 'room_not_allowed' | 'contact_not_allowed' | 'sign_in_required' | 'feature_off' | 'route_not_found' | 'bot_not_found' | 'conversation_not_found' | 'message_not_found' | 'file_not_found' | 'session_not_found' | 'ticket_not_found' | 'meeting_not_found' | 'action_item_not_found' | 'method_not_allowed' | 'bot_paused' | 'channel_not_ready' | 'conversation_busy' | 'conversation_closed' | 'idempotency_mismatch' | 'request_in_progress' | 'whatsapp_window_closed' | 'meeting_conflict' | 'reference_taken' | 'too_large' | 'unsupported_media_type' | 'rate_limited' | 'daily_limit' | 'internal' | 'answer_failed' | 'channel_failed' | 'assistant_not_ready' | 'unavailable';

export type ChannelAbility = 'chat' | 'sessions' | 'files' | 'rating' | 'person' | 'text' | 'media' | 'buttons' | 'list' | 'link' | 'location' | 'template' | 'notice' | 'ticket' | 'join' | 'schedule' | 'speak' | 'transcript' | 'report';

export type NoticeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export type TicketStatus = 'open' | 'in_progress' | 'resolved';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export type MeetingStatus = 'scheduled' | 'joining' | 'waiting' | 'in_call' | 'ended' | 'failed';

export type MeetingMode = 'notes' | 'chat' | 'voice';

export type ChatPreset = 'aurora' | 'classic' | 'minimal' | 'midnight' | 'paper' | 'glass' | 'candy' | 'forest' | 'sunset' | 'terminal' | 'brutal' | 'contrast';

export type ChatMode = 'auto' | 'light' | 'dark';

export type ChatLayout = 'bubble' | 'popup' | 'sidebar' | 'bar' | 'inline' | 'page';

export type ChatCorner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export type ChatSnap = 'none' | 'side' | 'edge' | 'corner';

export type ChatDragPart = 'both' | 'button' | 'window';

export type ChatPlaceMemory = 'always' | 'tab' | 'never';

export type ChatAvatarFit = 'cover' | 'contain';

export type ChatAvatarShape = 'theme' | 'circle' | 'rounded' | 'square' | 'free';

export type ChatLauncherMotion = 'none' | 'float' | 'pulse' | 'bounce' | 'wiggle';

export type ChatOpening = 'grow' | 'slide' | 'fade' | 'none';

export type ChatDevices = 'all' | 'desktop' | 'phone';

export type ChatPiece = 'header' | 'face' | 'size' | 'menu' | 'close' | 'time' | 'copy' | 'badge';

export interface Problem {
  error: {
    type: ProblemType;
    code: ProblemCode;
    message: string;
    /** The part of the request the problem is about. */
    param?: string;
    /** What Slack, WhatsApp, the meeting service or the assistant said. */
    detail?: string;
    requestId: string;
  };
}

export interface Done {
  ok: true;
}

export type Scope = 'bots:read' | 'bots:ask' | 'sessions:write' | 'conversations:read' | 'conversations:write' | 'conversations:delete' | 'storage:read' | 'storage:write' | 'whatsapp:send' | 'slack:send' | 'tickets:read' | 'tickets:write' | 'meetings:read' | 'meetings:write' | 'events:read';

export interface KeyInfo {
  name: string;
  hint: string;
  scopes: Scope[];
  allBots: boolean;
  botIds: string[];
  expiresAt: string | null;
  server: {
    version: string;
  };
}

export type ChannelType = 'slack' | 'whatsapp' | 'meet' | 'web';

export interface Channel {
  id: string;
  type: ChannelType;
  /** The Slack workspace, the WhatsApp number or the meeting service. */
  label: string;
  enabled: boolean;
  status: 'idle' | 'connected' | 'error';
  can: ChannelAbility[];
}

export interface Bot {
  id: string;
  name: string;
  description: string;
  audience: 'internal' | 'external';
  enabled: boolean;
  /** A language code, or `auto` when the bot follows the person. */
  language: string;
  channels: Channel[];
}

export interface BotList {
  items: Bot[];
}

export interface Source {
  title: string;
  url: string;
}

export interface AnswerUsage {
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  milliseconds: number;
}

export interface Answer {
  /** Markdown. */
  text: string;
  /** The bot left this to a person. */
  handedOff: boolean;
  handoffReason: string | null;
  sources: Source[];
  usage: AnswerUsage;
}

export interface AskInput {
  /** Up to 2,500,000 characters. */
  question: string;
  /** Earlier turns, oldest first. When they are more than the model of the bot can read at once, the oldest are left out. Up to 400. */
  history?: readonly {
    role: 'user' | 'assistant';
    /** Up to 2,500,000 characters. */
    content: string;
  }[];
  /** The slug of the project the question is about. Up to 120 characters. */
  project?: string;
  /** Whose question it is. Counts towards that person's daily limit. */
  user?: {
    id: string;
    /** Up to 120 characters. */
    name?: string;
  };
  /** Up to 20 short facts, such as a plan or a customer number. */
  attributes?: Record<string, string | number | boolean>;
  /** Overrides the bot's answer length for this question. */
  length?: 'short' | 'medium' | 'long';
  /** Answer as server-sent events of type AskEvent. `false` when left out. */
  stream?: boolean;
}

export type AskEvent =
  | {
    type: 'activity';
    activity: 'thinking' | 'reading';
  }
  | {
    type: 'delta';
    /** The next piece of the answer. */
    text: string;
  }
  | {
    type: 'answer';
    answer: Answer;
  }
  | {
    type: 'error';
    error: {
      type: ProblemType;
      code: ProblemCode;
      message: string;
    };
  };

export type ConversationStatus = 'open' | 'handoff' | 'closed';

export interface Conversation {
  id: string;
  botId: string;
  channel: ChannelType;
  status: ConversationStatus;
  title: string;
  contact: {
    id: string;
    name: string;
  };
  messageCount: number;
  /** ISO 8601, in UTC. */
  createdAt: string;
  /** ISO 8601, in UTC. */
  lastMessageAt: string;
}

export interface ConversationPage {
  items: Conversation[];
  next: string | null;
}

export interface FileInfo {
  id: string;
  name: string;
  mediaType: string;
  size: number | null;
  kind: 'image' | 'document' | 'audio' | 'video' | 'other';
}

export interface Message {
  id: string;
  conversationId: string;
  /** `assistant` is the bot, `agent` a person from the team, `event` something that happened, such as a hand-off. */
  role: 'user' | 'assistant' | 'agent' | 'event';
  author: string;
  /** Markdown for the assistant and the team. */
  text: string;
  event: 'greeting' | 'handoff' | 'reopened' | 'closed' | 'undelivered' | 'other' | null;
  files: FileInfo[];
  /** WhatsApp only. */
  delivery: 'sent' | 'delivered' | 'read' | 'failed' | null;
  rating: 'up' | 'down' | null;
  /** ISO 8601, in UTC. */
  createdAt: string;
}

export interface MessagePage {
  items: Message[];
  next: string | null;
}

export interface ReplyInput {
  /** Up to 4,000 characters. */
  text: string;
  /** Who answers, as the other side sees it. Up to 120 characters. */
  author?: string;
}

export interface ConversationUpdate {
  status: ConversationStatus;
}

export type ConversationEvent =
  | {
    type: 'conversation';
    conversation: Conversation;
  }
  | {
    type: 'message';
    message: Message;
  };

export type ExportEvent =
  | {
    type: 'conversation';
    conversation: Conversation;
  }
  | {
    type: 'messages';
    messages: Message[];
  }
  | {
    type: 'done';
    conversations: number;
    messages: number;
  }
  | {
    type: 'error';
    error: {
      type: ProblemType;
      code: ProblemCode;
      message: string;
    };
  };

export interface ContactDeleted {
  ok: true;
  conversations: number;
  tickets: number;
}

export interface ConversationDatabase {
  id: string;
  name: string;
  kind: 'postgres' | 'clickhouse';
  status: 'new' | 'ready' | 'error';
}

export interface BotStorage {
  /** `all`: conversations are kept. `needed`: their messages are deleted once the person has been quiet for `quietHours`. */
  keep: 'all' | 'needed';
  /** Counts with `needed`. 1 to 720. */
  quietHours: number;
  /** Counts with `all`: older messages are deleted everywhere. `0` keeps them always. 0 to 3650. */
  days: number;
  /** Counts with a database of your own: how many days of messages wizmoni holds as well. Older ones are only there. 7 to 365. */
  localDays: number;
  /** Card and account numbers, national ids and passwords are hidden before a message is stored. */
  mask: boolean;
  /** `null`: only in wizmoni. */
  database: ConversationDatabase | null;
  /** What `databaseId` can be set to. */
  databases: ConversationDatabase[];
  /** What wizmoni itself holds now. */
  held: {
    conversations: number;
    messages: number;
    /** `true`: there are very many, so the numbers are estimates. */
    estimated: boolean;
    oldestAt: string | null;
  };
  /** Conversations with something that is still to be written to the database. */
  waiting: number;
}

export interface BotStorageUpdate {
  /** `all`: conversations are kept. `needed`: their messages are deleted once the person has been quiet for `quietHours`. */
  keep?: 'all' | 'needed';
  /** Counts with `needed`. 1 to 720. */
  quietHours?: number;
  /** Counts with `all`: older messages are deleted everywhere. `0` keeps them always. 0 to 3650. */
  days?: number;
  /** Counts with a database of your own: how many days of messages wizmoni holds as well. Older ones are only there. 7 to 365. */
  localDays?: number;
  /** Card and account numbers, national ids and passwords are hidden before a message is stored. */
  mask?: boolean;
  /** `null`: only in wizmoni. */
  databaseId?: string | null;
  /** What happens to the database the bot leaves. `bring`: what is only there comes back. `delete`: it comes back and is deleted there. `leave`: it stays there, and wizmoni no longer shows it. `bring` when left out. */
  leaving?: 'bring' | 'delete' | 'leave';
}

export interface SessionInput {
  /** The key your page uses. Up to 200 characters. */
  publishableKey: string;
  user: {
    /** Your own id for the person. Their conversations follow it from device to device. */
    id: string;
    /** Up to 120 characters. */
    name?: string;
    /** Up to 200 characters. */
    email?: string;
  };
  /** Facts the assistant may use, such as a plan or a customer number. */
  attributes?: Record<string, string | number | boolean>;
  /** 60 to 86400, `3600` when left out. */
  ttlSeconds?: number;
}

export interface Session {
  id: string;
  token: string;
  /** ISO 8601, in UTC. */
  expiresAt: string;
  botId: string;
  userId: string;
}

export interface SessionsRevoked {
  revoked: number;
}

export type WhatsAppContent =
  | {
    type: 'text';
    /** Up to 4,096 characters. */
    text: string;
  }
  | {
    type: 'media';
    media: 'image' | 'video' | 'document' | 'audio';
    /** Up to 2,000 characters. */
    url: string;
    /** Up to 1,024 characters. */
    caption?: string;
    /** Up to 240 characters. */
    filename?: string;
  }
  | {
    type: 'buttons';
    /** Up to 1,024 characters. */
    text: string;
    /** Up to 3. */
    buttons: readonly {
      /** Up to 200 characters. */
      id: string;
      /** Up to 20 characters. */
      label: string;
    }[];
    /** Shown above the text. */
    header?: {
      type: 'text';
      /** Up to 60 characters. */
      text: string;
    } | {
      type: 'image' | 'video' | 'document';
      /** Up to 2,000 characters. */
      url: string;
      /** Up to 240 characters. */
      filename?: string;
    };
    /** Up to 60 characters. */
    footer?: string;
  }
  | {
    type: 'list';
    /** Up to 4,096 characters. */
    text: string;
    /** The words on the button that opens the list. Up to 20 characters. */
    button: string;
    /** Up to 10. */
    sections: readonly {
      /** Up to 24 characters. */
      title?: string;
      /** Up to 10. */
      rows: readonly {
        /** Up to 200 characters. */
        id: string;
        /** Up to 24 characters. */
        label: string;
        /** Up to 72 characters. */
        description?: string;
      }[];
    }[];
    /** Up to 60 characters. */
    header?: string;
    /** Up to 60 characters. */
    footer?: string;
  }
  | {
    type: 'link';
    /** Up to 1,024 characters. */
    text: string;
    /** Up to 20 characters. */
    label: string;
    /** Up to 2,000 characters. */
    url: string;
    /** Shown above the text. */
    header?: {
      type: 'text';
      /** Up to 60 characters. */
      text: string;
    } | {
      type: 'image' | 'video' | 'document';
      /** Up to 2,000 characters. */
      url: string;
      /** Up to 240 characters. */
      filename?: string;
    };
    /** Up to 60 characters. */
    footer?: string;
  }
  | {
    /** Asks the person to share where they are. */
    type: 'location';
    /** Up to 1,024 characters. */
    text: string;
  }
  | {
    type: 'template';
    name: string;
    language: string;
    /** What fills the text: a list for {{1}}, {{2}} …, or an object for named places such as {{first_name}}. */
    values?: readonly string[] | Record<string, string>;
    /** The photo, video or document of the header, the word that fills a text header, a place on the map or a product. */
    header?: {
      type: 'text';
      /** Up to 60 characters. */
      text: string;
      /** The name of the place, for a template with named places. */
      name?: string;
    } | {
      type: 'image' | 'video' | 'document';
      /** Up to 2,000 characters. */
      url: string;
      /** Up to 240 characters. */
      filename?: string;
    } | {
      type: 'location';
      /** -90 to 90. */
      latitude: number;
      /** -180 to 180. */
      longitude: number;
      /** Up to 200 characters. */
      name?: string;
      /** Up to 500 characters. */
      address?: string;
    } | {
      type: 'product';
      catalogId: string;
      productId: string;
    };
    /** Only the buttons with a changing part. Up to 10. */
    buttons?: readonly {
      /** Its place on the template, from 0. 0 to 9. */
      index: number;
      type: 'link' | 'reply' | 'copy' | 'form' | 'catalog' | 'products';
      /** The end of the link, the id you get back, the code to copy, the token of the form, or the product whose photo is shown. Up to 2,000 characters. */
      value: string;
      /** The name of the place in the link, for a template with named places. */
      name?: string;
      /** The products behind a `products` button. Up to 10. */
      sections?: readonly {
        /** Up to 24 characters. */
        title?: string;
        /** Up to 30. */
        items: readonly string[];
      }[];
    }[];
    /** The cards of a carousel, in the order of the template. Up to 10. */
    cards?: readonly {
      type: 'image' | 'video';
      /** Up to 2,000 characters. */
      url: string;
      /** What fills the text of the card. */
      values?: readonly string[] | Record<string, string>;
      /** Only the buttons with a changing part. Up to 2. */
      buttons?: readonly {
        /** Its place on the template, from 0. 0 to 9. */
        index: number;
        type: 'link' | 'reply';
        /** Up to 2,000 characters. */
        value: string;
        /** The name of the place in the link, for a template with named places. */
        name?: string;
      }[];
    }[];
    /** When a limited-time offer ends. */
    offerEndsAt?: string;
    /** The one-time code of an authentication template. Up to 15 characters. */
    code?: string;
    /** The words to keep in the conversation; the template name when empty. Up to 1,024 characters. */
    preview?: string;
  };

export interface WhatsAppInput {
  /** The number with its country code. */
  to: string;
  /** How the conversation is listed. Up to 120 characters. */
  name?: string;
  message: WhatsAppContent;
  /** Which number to send from, when the bot has more than one. */
  channelId?: string;
  /** Send even when no message from the person was seen in the last 24 hours. `false` when left out. */
  ignoreWindow?: boolean;
}

export interface WhatsAppSent {
  message: Message;
  conversationId: string;
  providerId: string | null;
  windowClosesAt: string | null;
}

export interface NoticeInput {
  /** The Slack channel's id. Left out: the ticket channel set for the bot. */
  room?: string;
  /** Up to 200 characters. */
  title?: string;
  /** Markdown. Up to 8,000 characters. */
  text?: string;
  /** `neutral` when left out. */
  tone?: NoticeTone;
  /** Up to 20. */
  fields?: readonly {
    /** Up to 80 characters. */
    label: string;
    /** Up to 1,000 characters. */
    value: string;
  }[];
  /** Up to 5. */
  links?: readonly {
    /** Up to 75 characters. */
    label: string;
    /** Up to 2,000 characters. */
    url: string;
  }[];
  /** Up to 300 characters. */
  footer?: string;
  /** The `id` of a notice; this one goes under it, in its thread. Up to 80 characters. */
  replyTo?: string;
  /** Which Slack workspace, when the bot is in more than one. */
  channelId?: string;
}

export interface NoticeUpdate {
  /** Up to 200 characters. */
  title?: string;
  /** Up to 8,000 characters. */
  text?: string;
  /** `neutral` when left out. */
  tone?: NoticeTone;
  /** Up to 20. */
  fields?: readonly {
    /** Up to 80 characters. */
    label: string;
    /** Up to 1,000 characters. */
    value: string;
  }[];
  /** Up to 5. */
  links?: readonly {
    /** Up to 75 characters. */
    label: string;
    /** Up to 2,000 characters. */
    url: string;
  }[];
  /** Up to 300 characters. */
  footer?: string;
  channelId?: string;
}

export interface Notice {
  /** Use it to change the message or to answer under it. */
  id: string;
  room: string;
  ts: string;
}

export interface TicketInput {
  /** Up to 200 characters. */
  title: string;
  /** Markdown. Up to 8,000 characters. */
  body?: string;
  /** `normal` when left out. */
  priority?: TicketPriority;
  requester?: {
    /** Up to 128 characters. */
    id?: string;
    /** Up to 120 characters. */
    name?: string;
    /** Up to 200 characters. */
    email?: string;
  };
  /** Up to 20. */
  fields?: readonly {
    /** Up to 80 characters. */
    label: string;
    /** Up to 1,000 characters. */
    value: string;
  }[];
  /** Up to 10. */
  labels?: readonly string[];
  /** Your own id. A second ticket with the same reference is refused. Up to 200 characters. */
  reference?: string;
  /** The Slack channel's id. Left out: the ticket channel set for the bot. */
  room?: string;
  /** Ties the ticket to a conversation: what the team writes under it in Slack goes to the person. */
  conversationId?: string;
  channelId?: string;
}

export interface Ticket {
  id: string;
  botId: string;
  number: number;
  title: string;
  body: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignee: string;
  requester: {
    id: string;
    name: string;
    email: string;
  } | null;
  fields: {
    label: string;
    value: string;
  }[];
  labels: string[];
  reference: string | null;
  conversationId: string | null;
  room: string;
  /** ISO 8601, in UTC. */
  createdAt: string;
  /** ISO 8601, in UTC. */
  updatedAt: string;
  resolvedAt: string | null;
}

export interface TicketPage {
  items: Ticket[];
  next: string | null;
}

export interface TicketUpdate {
  /** Up to 200 characters. */
  title?: string;
  /** Up to 8,000 characters. */
  body?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  /** Up to 120 characters. */
  assignee?: string;
  /** Up to 10. */
  labels?: readonly string[];
}

export interface TicketEntry {
  id: string;
  kind: 'comment' | 'status';
  source: 'api' | 'slack' | 'visitor' | 'console';
  author: string;
  text: string;
  /** ISO 8601, in UTC. */
  createdAt: string;
}

export interface TicketEntryPage {
  items: TicketEntry[];
  next: string | null;
}

export interface TicketCommentInput {
  /** Up to 4,000 characters. */
  text: string;
  /** Up to 120 characters. */
  author?: string;
}

export interface MeetingInput {
  /** https://meet.google.com/abc-defg-hij. Up to 500 characters. */
  url: string;
  /** Up to 120 characters. */
  title?: string;
  /** `notes` only listens, `chat` answers in the chat, `voice` speaks. `notes` when left out. */
  mode?: MeetingMode;
  /** Left out: joins now. */
  joinAt?: string;
  /** The slug of the project the meeting is about. Up to 120 characters. */
  project?: string;
  channelId?: string;
}

export interface ActionItem {
  id: string;
  text: string;
  owner: string;
  due: string;
  done: boolean;
}

export interface Meeting {
  id: string;
  botId: string;
  title: string;
  url: string;
  status: MeetingStatus;
  mode: MeetingMode;
  joinAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  answers: number;
  report: 'none' | 'pending' | 'ready' | 'failed';
  openItems: number;
  error: string | null;
  /** ISO 8601, in UTC. */
  createdAt: string;
}

export interface MeetingPage {
  items: Meeting[];
  next: string | null;
}

export interface MeetingReport {
  summary: string;
  topics: {
    title: string;
    notes: string[];
  }[];
  decisions: string[];
  openQuestions: string[];
  writtenAt: string | null;
}

export interface MeetingDetail {
  meeting: Meeting;
  transcript: {
    id: string;
    kind: 'speech' | 'chat' | 'bot' | 'event';
    speaker: string;
    text: string;
    /** ISO 8601, in UTC. */
    at: string;
  }[];
  report: MeetingReport | null;
  items: ActionItem[];
}

export interface ActionItemUpdate {
  done: boolean;
}

export type BotEvent =
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    type: 'message.created';
    conversation: Conversation;
    message: Message;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    /** A WhatsApp message was delivered, read or failed, or an answer was rated. */
    type: 'message.updated';
    conversation: Conversation;
    message: Message;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    type: 'conversation.updated';
    conversation: Conversation;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    /** Someone deleted it, or it was kept as long as the bot keeps conversations. Delete your own copy too. */
    type: 'conversation.deleted';
    conversationId: string;
    channel: ChannelType;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    type: 'ticket.created';
    ticket: Ticket;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    type: 'ticket.updated';
    ticket: Ticket;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    type: 'ticket.commented';
    ticket: Ticket;
    entry: TicketEntry;
  }
  | {
    /** Goes up with every event. Send it back as `after` to go on from there. */
    id: string;
    botId: string;
    /** ISO 8601, in UTC. */
    createdAt: string;
    type: 'meeting.updated';
    meeting: Meeting;
  };

export interface EventPage {
  items: BotEvent[];
  /** Pass it as `after` next time, also when `items` is empty. */
  cursor: string;
  more: boolean;
}

export interface ChatAppearance {
  preset: ChatPreset;
  mode: ChatMode;
  accent: string;
  layout: ChatLayout;
  corner: ChatCorner;
  draggable: boolean;
  title: string;
  subtitle: string;
  avatarUrl: string;
  teaser: string;
  /** Where the closed chat starts, from the left and from the top of the page, such as `85% 40%`. Empty: in its corner. */
  position?: string;
  snap?: ChatSnap;
  dragPart?: ChatDragPart;
  rememberPlace?: ChatPlaceMemory;
  resizable?: boolean;
  /** Empty: the one the theme brings. */
  launcher?: '' | 'face' | 'icon' | 'avatar' | 'pill' | 'none';
  launcherLabel?: string;
  launcherUrl?: string;
  avatarBusyUrl?: string;
  avatarFit?: ChatAvatarFit;
  avatarShape?: ChatAvatarShape;
  launcherMotion?: ChatLauncherMotion;
  opening?: ChatOpening;
  backgroundUrl?: string;
  hide?: ChatPiece[];
  openAfterMs?: number;
  devices?: ChatDevices;
  pages?: string[];
}

export interface ChatConfig {
  bot: {
    id: string;
    name: string;
    description: string;
  };
  /** `required`: only people your server opened a session for may chat. */
  signIn: 'required' | 'optional';
  language: string;
  greeting: string;
  starters: string[];
  features: {
    files: boolean;
    rating: boolean;
    history: boolean;
    person: boolean;
  };
  limits: {
    /** Characters in one message. */
    message: number;
    /** Files with one message. */
    files: number;
    imageBytes: number;
    fileBytes: number;
    /** All files of one message together. */
    totalBytes?: number;
  };
  privacyUrl: string | null;
  appearance: ChatAppearance;
}

export interface ChatStart {
  /** Up to 120 characters. */
  name?: string;
}

export interface ChatSession {
  token: string;
  /** ISO 8601, in UTC. */
  expiresAt: string;
  signedIn: boolean;
  name: string;
}

export interface ChatConversation {
  id: string;
  status: ConversationStatus;
  title: string;
  messageCount: number;
  /** The bot is writing right now. */
  answering: boolean;
  /** ISO 8601, in UTC. */
  createdAt: string;
  /** ISO 8601, in UTC. */
  lastMessageAt: string;
}

export interface ChatConversationPage {
  items: ChatConversation[];
  next: string | null;
}

export interface ChatSend {
  /** A new id for every message. Sending the same one again never answers twice. */
  id: string;
  /** At most `limits.message` of the chat config, which the owner of the bot sets. Up to 2,500,000 characters. */
  text?: string;
  /** Left out: starts a new conversation. */
  conversationId?: string;
  /** The page the person is on. Its query string is dropped. */
  page?: {
    /** Up to 2,000 characters. */
    url?: string;
    /** Up to 300 characters. */
    title?: string;
  };
  /** Up to 20 characters. */
  locale?: string;
}

export type ChatEvent =
  | {
    type: 'conversation';
    conversation: ChatConversation;
  }
  | {
    type: 'message';
    message: Message;
  }
  | {
    type: 'activity';
    activity: 'thinking' | 'reading';
  }
  | {
    type: 'delta';
    /** The next piece of the answer. */
    text: string;
  }
  | {
    type: 'done';
  }
  | {
    type: 'error';
    error: {
      type: ProblemType;
      code: ProblemCode;
      message: string;
    };
  };

export interface ChatRating {
  rating: 'up' | 'down' | null;
  /** Up to 1,000 characters. */
  comment?: string;
}

export interface ChatSessionInfo {
  /** ISO 8601, in UTC. */
  expiresAt: string;
  signedIn: boolean;
  name: string;
}

export interface ApiRoutes {
  /** See what this key may do */
  'key.get': { params: undefined; query: undefined; body: undefined; response: KeyInfo; stream: undefined };
  /** List the bots */
  'bots.list': { params: undefined; query: undefined; body: undefined; response: BotList; stream: undefined };
  /** Get a bot and what it can do */
  'bots.get': { params: { botId: string }; query: undefined; body: undefined; response: Bot; stream: undefined };
  /** Ask a bot a question */
  'bots.ask': { params: { botId: string }; query: undefined; body: AskInput; response: Answer; stream: AskEvent };
  /** Open a chat session for a signed-in person */
  'sessions.create': { params: { botId: string }; query: undefined; body: SessionInput; response: Session; stream: undefined };
  /** Close a chat session */
  'sessions.revoke': { params: { botId: string; sessionId: string }; query: undefined; body: undefined; response: Done; stream: undefined };
  /** Close every chat session of a person */
  'sessions.revokeUser': { params: { botId: string; userId: string }; query: undefined; body: undefined; response: SessionsRevoked; stream: undefined };
  /** List conversations */
  'conversations.list': { params: { botId: string }; query: { cursor?: string; limit?: number; channel?: ChannelType; status?: ConversationStatus; contact?: string; search?: string; from?: string; to?: string }; body: undefined; response: ConversationPage; stream: undefined };
  /** Read whole conversations, one after the other */
  'conversations.export': { params: { botId: string }; query: { channel?: ChannelType; status?: ConversationStatus; contact?: string; search?: string; from?: string; to?: string }; body: undefined; response: undefined; stream: ExportEvent };
  /** Get a conversation */
  'conversations.get': { params: { botId: string; conversationId: string }; query: undefined; body: undefined; response: Conversation; stream: undefined };
  /** Hand a conversation over, reopen or close it */
  'conversations.update': { params: { botId: string; conversationId: string }; query: undefined; body: ConversationUpdate; response: Conversation; stream: undefined };
  /** Delete a conversation for good */
  'conversations.delete': { params: { botId: string; conversationId: string }; query: undefined; body: undefined; response: Done; stream: undefined };
  /** List the messages of a conversation */
  'conversations.messages': { params: { botId: string; conversationId: string }; query: { cursor?: string; limit?: number; order?: 'asc' | 'desc' }; body: undefined; response: MessagePage; stream: undefined };
  /** Answer as a person of the team */
  'conversations.reply': { params: { botId: string; conversationId: string }; query: undefined; body: ReplyInput; response: Message; stream: undefined };
  /** Follow a conversation as it happens */
  'conversations.listen': { params: { botId: string; conversationId: string }; query: { after?: string }; body: undefined; response: undefined; stream: ConversationEvent };
  /** Delete everything a bot knows about a person */
  'contacts.delete': { params: { botId: string; contactId: string }; query: { tickets?: 'true' | 'false' }; body: undefined; response: ContactDeleted; stream: undefined };
  /** See how conversations are kept */
  'storage.get': { params: { botId: string }; query: undefined; body: undefined; response: BotStorage; stream: undefined };
  /** Change how conversations are kept */
  'storage.update': { params: { botId: string }; query: undefined; body: BotStorageUpdate; response: BotStorage; stream: undefined };
  /** Send a WhatsApp message */
  'whatsapp.send': { params: { botId: string }; query: undefined; body: WhatsAppInput; response: WhatsAppSent; stream: undefined };
  /** Post a message in Slack */
  'slack.post': { params: { botId: string }; query: undefined; body: NoticeInput; response: Notice; stream: undefined };
  /** Change a message posted in Slack */
  'slack.update': { params: { botId: string; noticeId: string }; query: undefined; body: NoticeUpdate; response: Notice; stream: undefined };
  /** List tickets */
  'tickets.list': { params: { botId: string }; query: { cursor?: string; limit?: number; status?: TicketStatus; reference?: string }; body: undefined; response: TicketPage; stream: undefined };
  /** Open a ticket in Slack */
  'tickets.create': { params: { botId: string }; query: undefined; body: TicketInput; response: Ticket; stream: undefined };
  /** Get a ticket */
  'tickets.get': { params: { botId: string; ticketId: string }; query: undefined; body: undefined; response: Ticket; stream: undefined };
  /** Change a ticket */
  'tickets.update': { params: { botId: string; ticketId: string }; query: undefined; body: TicketUpdate; response: Ticket; stream: undefined };
  /** List the comments and changes of a ticket */
  'tickets.entries': { params: { botId: string; ticketId: string }; query: { cursor?: string; limit?: number; order?: 'asc' | 'desc' }; body: undefined; response: TicketEntryPage; stream: undefined };
  /** Comment on a ticket */
  'tickets.comment': { params: { botId: string; ticketId: string }; query: undefined; body: TicketCommentInput; response: TicketEntry; stream: undefined };
  /** List meetings */
  'meetings.list': { params: { botId: string }; query: { cursor?: string; limit?: number; status?: MeetingStatus }; body: undefined; response: MeetingPage; stream: undefined };
  /** Send the bot to a meeting */
  'meetings.create': { params: { botId: string }; query: undefined; body: MeetingInput; response: Meeting; stream: undefined };
  /** Get a meeting with its transcript and notes */
  'meetings.get': { params: { botId: string; meetingId: string }; query: undefined; body: undefined; response: MeetingDetail; stream: undefined };
  /** Leave a meeting, or call off a planned one */
  'meetings.leave': { params: { botId: string; meetingId: string }; query: undefined; body: undefined; response: Meeting; stream: undefined };
  /** Write the notes of a meeting, or write them again */
  'meetings.report': { params: { botId: string; meetingId: string }; query: undefined; body: undefined; response: MeetingDetail; stream: undefined };
  /** Tick an action item */
  'meetings.item': { params: { botId: string; meetingId: string; itemId: string }; query: undefined; body: ActionItemUpdate; response: Done; stream: undefined };
  /** Read what happened */
  'events.list': { params: undefined; query: { after?: string; types?: string; bot?: string; limit?: number }; body: undefined; response: EventPage; stream: undefined };
  /** Follow what happens */
  'events.listen': { params: undefined; query: { after?: string; types?: string; bot?: string }; body: undefined; response: undefined; stream: BotEvent };
  /** Get what a page needs to show the chat */
  'chat.config': { params: { botId: string }; query: undefined; body: undefined; response: ChatConfig; stream: undefined };
  /** Open a chat for an anonymous visitor */
  'chat.start': { params: { botId: string }; query: undefined; body: ChatStart; response: ChatSession; stream: undefined };
  /** Check a chat session */
  'chat.session': { params: undefined; query: undefined; body: undefined; response: ChatSessionInfo; stream: undefined };
  /** Close this chat session */
  'chat.end': { params: undefined; query: undefined; body: undefined; response: Done; stream: undefined };
  /** Get a new token for an anonymous visitor's chat */
  'chat.renew': { params: undefined; query: undefined; body: undefined; response: ChatSession; stream: undefined };
  /** List this person's conversations */
  'chat.conversations': { params: undefined; query: { cursor?: string; limit?: number }; body: undefined; response: ChatConversationPage; stream: undefined };
  /** List the messages of a conversation */
  'chat.messages': { params: { conversationId: string }; query: { cursor?: string; limit?: number; order?: 'asc' | 'desc' }; body: undefined; response: MessagePage; stream: undefined };
  /** Send a message and get the answer as it is written */
  'chat.send': { params: undefined; query: undefined; body: ChatSend; response: undefined; stream: ChatEvent };
  /** Follow a conversation as it happens */
  'chat.listen': { params: { conversationId: string }; query: { after?: string }; body: undefined; response: undefined; stream: ChatEvent };
  /** Ask for a person */
  'chat.person': { params: { conversationId: string }; query: undefined; body: undefined; response: ChatConversation; stream: undefined };
  /** Finish a conversation */
  'chat.close': { params: { conversationId: string }; query: undefined; body: undefined; response: ChatConversation; stream: undefined };
  /** Rate an answer */
  'chat.rate': { params: { messageId: string }; query: undefined; body: ChatRating; response: Message; stream: undefined };
  /** Get a file sent in the chat */
  'chat.file': { params: { fileId: string }; query: undefined; body: undefined; response: Blob; stream: undefined };
}

export type RouteName = keyof ApiRoutes;
