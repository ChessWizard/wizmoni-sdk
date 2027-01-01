import type { ChatConfig, ChatConversation, FileInfo, Message } from '../../../core/api/types';
import type { ApiErrorCode } from '../../../core/errors';
import { isApiError, isConnectionError } from '../../../core/errors';

/**
 * `idle` before anything was asked, `signed-out` when only people your site has signed in may chat
 * and nobody is, `failed` when the chat could not be reached or was refused.
 */
export type ChatPhase = 'idle' | 'loading' | 'ready' | 'signed-out' | 'failed';

/** `thinking` and `reading` before the first words, `writing` while they arrive, `waiting` while the connection is away. */
export type ChatActivity = 'thinking' | 'reading' | 'writing' | 'waiting';

export interface ChatFile extends Omit<FileInfo, 'id'> {
  /** Null until the file has arrived. */
  id: string | null;
  /** What the person chose, on the page they chose it on. */
  source?: Blob;
}

export interface ChatProblem {
  code: ApiErrorCode | 'offline' | 'timeout' | 'failed';
  message: string;
  /** Seconds to wait before it is worth trying again. */
  retryAfter: number | null;
}

export interface ChatItem {
  /** Stays the same from the first keystroke of an answer to its last, and from sending a message to its arrival. */
  key: string;
  /** The id at the API; null until it is known. */
  id: string | null;
  role: Message['role'];
  event: Message['event'];
  author: string;
  text: string;
  files: ChatFile[];
  rating: Message['rating'];
  createdAt: string;
  /** `queued` waits for the answer before it, `writing` is an answer that is still growing. */
  state: 'queued' | 'sending' | 'writing' | 'done' | 'failed';
  problem: ChatProblem | null;
}

export interface ChatHistory {
  items: ChatConversation[];
  /** There are older ones to load. */
  more: boolean;
}

export interface ChatState {
  phase: ChatPhase;
  config: ChatConfig | null;
  signedIn: boolean;
  conversation: ChatConversation | null;
  items: ChatItem[];
  /** There are older messages to load. */
  more: boolean;
  activity: ChatActivity | null;
  /** Answers nobody has looked at yet. */
  unread: number;
  /** Earlier conversations; null until they were asked for. */
  history: ChatHistory | null;
  problem: ChatProblem | null;
}

export const EMPTY: ChatState = { phase: 'idle', config: null, signedIn: false, conversation: null, items: [], more: false, activity: null, unread: 0, history: null, problem: null };

export const GREETING = 'greeting';

export function problemOf(error: unknown, offline = false): ChatProblem {
  if (isApiError(error)) return { code: error.code, message: error.message, retryAfter: error.retryAfter };
  if (isConnectionError(error)) return { code: offline ? 'offline' : 'timeout', message: error.message, retryAfter: null };
  return { code: 'failed', message: error instanceof Error ? error.message : String(error), retryAfter: null };
}

export function greetingItem(text: string, author: string): ChatItem[] {
  return text ? [{ key: GREETING, id: null, role: 'assistant', event: 'greeting', author, text, files: [], rating: null, createdAt: new Date().toISOString(), state: 'done', problem: null }] : [];
}

/** The API writes the names of the files in front of the words, so that a text always says what was sent. Here the files are shown by themselves. */
function wordsBeside(text: string, files: readonly FileInfo[]): string {
  const names = files.map((file) => `[${file.name}]`).join(' ');
  return names && text.startsWith(names) ? text.slice(names.length).trim() : text;
}

export function itemOf(message: Message, key = message.id): ChatItem {
  const { id, role, event, author, files, rating, createdAt } = message;
  return { key, id, role, event, author, text: wordsBeside(message.text, files), files, rating, createdAt, state: 'done', problem: null };
}

const isAhead = (item: ChatItem) => item.state === 'queued';

function filesOf(message: Message, before: ChatItem | undefined): ChatFile[] {
  return message.files.map((file, index) => (before?.files[index]?.source ? { ...file, source: before.files[index]?.source } : file));
}

/** Puts a message where it belongs: over the one it completes, or after the last one that is not still waiting to be sent. */
export function place(items: readonly ChatItem[], message: Message, key?: string): ChatItem[] {
  const at = items.findIndex((item) => (key !== undefined && item.key === key) || item.id === message.id || (message.event === 'greeting' && item.key === GREETING));
  const before = items[at];
  const next = { ...itemOf(message, before?.key ?? key), files: filesOf(message, before) };
  if (before) return items.map((item, index) => (index === at ? next : item));
  return insert(items, next);
}

export function insert(items: readonly ChatItem[], item: ChatItem): ChatItem[] {
  const ahead = items.findIndex(isAhead);
  return ahead === -1 ? [...items, item] : [...items.slice(0, ahead), item, ...items.slice(ahead)];
}

export function change(items: readonly ChatItem[], key: string, changes: Partial<ChatItem>): ChatItem[] {
  return items.map((item) => (item.key === key ? { ...item, ...changes } : item));
}

export function lastId(items: readonly ChatItem[]): string | undefined {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const id = items[index]?.id;
    if (id) return id;
  }
  return undefined;
}
