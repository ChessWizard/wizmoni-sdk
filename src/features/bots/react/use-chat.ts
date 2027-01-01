import type { ChatClientOptions, ChatState } from '@wizmoni/sdk/chat';
import { ChatClient } from '@wizmoni/sdk/chat';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export interface UseChatOptions {
  /**
   * Whether your chat is on screen. What arrives while it is not counts as unread, and nothing is loaded before it is needed.
   * On when left out. A client you pass in is only watched, unless you say something here.
   */
  visible?: boolean;
}

export interface UseChat extends ChatState {
  /** Sends, retries, rates and everything else. */
  client: ChatClient;
}

const isClient = (source: ChatClient | ChatClientOptions): source is ChatClient => typeof (source as ChatClient).getState === 'function';

/** A chat to draw yourself: the state of the conversation, and the client that changes it. */
export function useChat(source: ChatClient | ChatClientOptions, { visible }: UseChatOptions = {}): UseChat {
  const given = isClient(source) ? source : null;
  const options = given ? null : (source as ChatClientOptions);
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  const identity = options ? JSON.stringify([options.apiUrl, options.bot, options.publishableKey, options.sessionUrl, options.name, options.locale, options.page, options.remember, options.resumeHours]) : given;
  const make = (): { identity: unknown; client: ChatClient } => {
    if (!options) return { identity, client: given as ChatClient };
    const { getSession, fetch } = options;
    return {
      identity,
      client: new ChatClient({
        ...options,
        getSession: getSession && ((...asked) => (latest.current?.getSession ?? getSession)(...asked)),
        fetch: fetch && ((...asked) => (latest.current?.fetch ?? fetch)(...asked)),
      }),
    };
  };
  const [kept, keep] = useState(make);
  let current = kept;
  if (kept.identity !== identity) {
    current = make();
    keep(current);
  }

  const { client } = current;
  const state = useSyncExternalStore(client.subscribe, client.getState, client.getState);
  const isShown = visible ?? (options ? true : undefined);
  useEffect(() => (isShown === undefined ? undefined : client.connect()), [client, isShown === undefined]);
  useEffect(() => {
    if (isShown === undefined) return undefined;
    client.setVisible(isShown);
    void (isShown ? client.load() : client.catchUp().catch(() => undefined));
    return () => client.setVisible(false);
  }, [client, isShown]);
  return { ...state, client };
}
