'use client';

import type { ChatAttributes, ChatSettings, WizmoniChatElement } from '@wizmoni/sdk/chat';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export { MessageText } from './features/bots/react/message-text';
export type { MessageTextProps } from './features/bots/react/message-text';
export { useChat } from './features/bots/react/use-chat';
export type { UseChat, UseChatOptions } from './features/bots/react/use-chat';
export { WizmoniChat } from './features/bots/react/wizmoni-chat';
export type { WizmoniChatProps } from './features/bots/react/wizmoni-chat';

/** The props of the plain `<wizmoni-chat>` tag in JSX. From React 19 on, `options` takes what does not fit into an attribute. */
export type WizmoniChatTagProps = DetailedHTMLProps<HTMLAttributes<WizmoniChatElement>, WizmoniChatElement> & ChatAttributes & { options?: Partial<ChatSettings> };

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'wizmoni-chat': WizmoniChatTagProps;
    }
  }
}
