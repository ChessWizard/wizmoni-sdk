import type { ChatElementEvents, ChatItem, ChatSettings, WizmoniChatElement } from '@wizmoni/sdk/chat';
import { defineChat } from '@wizmoni/sdk/chat';
import type { CSSProperties, ReactNode } from 'react';
import { createElement, forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Connection = Pick<ChatSettings, 'apiUrl' | 'bot' | 'publishableKey'> | Required<Pick<ChatSettings, 'client'>>;

interface Extras {
  id?: string;
  className?: string;
  style?: CSSProperties;
  /** Your own parts of the chat: elements with `slot="launcher"`, `"header"`, `"empty"` or `"footer"`. */
  children?: ReactNode;
  /** Open or closed. Change it at any time; people can still open and close the chat, which `onOpen` and `onClose` tell you. */
  open?: boolean;
  /** Draws a message yourself. Return null to keep the usual look. */
  renderMessage?: (message: ChatItem) => ReactNode;
  onReady?: (config: ChatElementEvents['ready']) => void;
  onOpen?: () => void;
  onClose?: () => void;
  /** The bot or your team wrote something new. */
  onMessage?: (message: ChatElementEvents['message']) => void;
  /** A conversation began, went to your team, came back or ended. */
  onConversation?: (conversation: ChatElementEvents['conversation']) => void;
  /** Its button or its window went to another place. */
  onMove?: (move: ChatElementEvents['move']) => void;
  onProblem?: (problem: ChatElementEvents['problem']) => void;
}

export type WizmoniChatProps = Omit<Partial<ChatSettings>, 'renderMessage' | 'open'> & Connection & Extras;

interface Drawn {
  item: ChatItem;
  place: HTMLElement;
}

const EVENTS = ['ready', 'open', 'close', 'message', 'conversation', 'move', 'problem'] as const;

interface Latest {
  renderMessage: WizmoniChatProps['renderMessage'];
  handlers: { [Type in (typeof EVENTS)[number]]?: ((detail: never) => void) | undefined };
}

/** A server lays nothing out, and React 18 warns about effects that wait for that. */
const useBeforePaint = typeof document === 'undefined' ? useEffect : useLayoutEffect;

const isSame = (one: object, other: object) => {
  const names = Object.keys(one);
  return names.length === Object.keys(other).length && names.every((name) => Object.is(one[name as never], other[name as never]));
};

/** The chat as a component. Its props are the options of `createChat()`; the ref gives you the element, to open it or to ask something. */
export const WizmoniChat = forwardRef<WizmoniChatElement, WizmoniChatProps>(function WizmoniChat(props, ref) {
  const { id, className, style, children, renderMessage, onReady, onOpen, onClose, onMessage, onConversation, onMove, onProblem, ...settings } = props;
  const own = useRef<WizmoniChatElement | null>(null);
  const given = useRef<object>({});
  const wasOpen = useRef(settings.open);
  const latest = useRef<Latest>({ renderMessage, handlers: {} });
  const places = useRef(new Map<string, HTMLElement>());
  const [drawn, setDrawn] = useState<readonly Drawn[]>([]);
  const [isKnown, setKnown] = useState(false);

  useImperativeHandle(ref, () => own.current as WizmoniChatElement, []);

  const draw = useCallback((item: ChatItem): HTMLElement | null => {
    const node = latest.current.renderMessage?.(item);
    if (node === null || node === undefined || node === false) return null;
    const place = places.current.get(item.key) ?? document.createElement('div');
    places.current.set(item.key, place);
    setDrawn((before) => [...before.filter((known) => known.item.key !== item.key && known.place.parentNode), { item, place }]);
    return place;
  }, []);

  useBeforePaint(() => {
    defineChat();
    setKnown(true);
  }, []);

  useBeforePaint(() => {
    latest.current = { renderMessage, handlers: { ready: onReady, open: onOpen, close: onClose, message: onMessage, conversation: onConversation, move: onMove, problem: onProblem } };
    const next = { ...settings, ...(renderMessage ? { renderMessage: draw } : {}) };
    if (isSame(given.current, next)) return;
    given.current = next;
    (own.current as WizmoniChatElement).options = next;
  });

  useBeforePaint(() => {
    const element = own.current as WizmoniChatElement;
    const stops = EVENTS.map((type) => element.on(type, (detail) => latest.current.handlers[type]?.(detail as never)));
    return () => {
      stops.forEach((stop) => stop());
      queueMicrotask(() => {
        if (!element.isConnected) element.destroy();
      });
    };
  }, []);

  useBeforePaint(() => {
    if (wasOpen.current === settings.open) return;
    wasOpen.current = settings.open;
    if (settings.open === true) own.current?.open();
    else if (settings.open === false) own.current?.close();
  }, [settings.open]);

  return createElement('wizmoni-chat', { ref: own, id, class: className, style } as object, isKnown ? children : null, ...drawn.map(({ item, place }) => createPortal(renderMessage?.(item), place, item.key)));
});
