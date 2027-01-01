import { defineChat } from '@wizmoni/sdk/chat';

if (typeof customElements !== 'undefined') defineChat();

export { WizmoniChatElement, defineChat } from '@wizmoni/sdk/chat';
export type { ChatAttributes, ChatElementEvents, ChatSettings } from '@wizmoni/sdk/chat';
