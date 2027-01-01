import type { ChatClient } from '../../chat/client';
import type { ChatItem } from '../../chat/state';
import type { FullLook } from '../look';
import type { Words } from '../texts';
import type { Shelf } from './files';

/** What every part of the chat can see and do. */
export interface Scene {
  readonly host: HTMLElement;
  readonly root: ShadowRoot;
  readonly client: ChatClient;
  readonly shelf: Shelf;
  look: FullLook;
  words: Words;
  isOpen: boolean;
  open(): void;
  close(): void;
  ask(text: string, files?: readonly File[]): void;
  /** People moved the chat or changed its size. */
  readonly isMoved: boolean;
  putBack(): void;
  /** Reads a text out to people who use a screen reader. */
  announce(text: string): void;
  /** Draws everything again before the next picture. */
  refresh(): void;
}

/** Nobody has written yet, so the chat greets instead of showing messages. */
export function isFresh(items: readonly ChatItem[]): boolean {
  return items.every((item) => item.event === 'greeting');
}
