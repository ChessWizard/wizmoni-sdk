import { WizmoniError } from '../../../core/errors';
import type { ChatClientOptions } from '../chat/client';
import type { WizmoniChatElement } from './element';
import { TAG, defineChat } from './element';
import type { ChatSettings } from './settings';

interface Place {
  /** Where the chat goes: an element or a selector. The end of the page when left out. */
  target?: Element | string;
}

type Connection = Pick<ChatClientOptions, 'apiUrl' | 'bot' | 'publishableKey'>;

export type CreateChatOptions = Place & Partial<ChatSettings> & (Connection | Required<Pick<ChatSettings, 'client'>>);

/** Puts a chat on the page and gives you its element, to open it, ask it something or change it later. */
export function createChat({ target, ...settings }: CreateChatOptions): WizmoniChatElement {
  if (typeof document === 'undefined') throw new WizmoniError('createChat() needs a page. On a server, use the client of "@wizmoni/sdk".');
  defineChat();
  const element = document.createElement(TAG);
  element.configure(settings);
  const place = () => (typeof target === 'string' ? document.querySelector(target) : (target ?? document.body));
  const put = () => {
    const into = place();
    if (into) into.append(element);
    else console.error(`[wizmoni] There is no element for the target "${target as string}".`);
  };
  if (place() || document.readyState !== 'loading') put();
  else document.addEventListener('DOMContentLoaded', put, { once: true });
  return element;
}
