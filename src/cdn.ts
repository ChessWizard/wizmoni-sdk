import type { WizmoniChatElement } from './chat';
import { createChat, defineChat } from './chat';
import { readAttributes } from './features/bots/widget/settings';

export { ChatClient, LANGUAGES, MarkdownView, PRESET_NAMES, PRESETS, THEME_TOKENS, VERSION, createChat, defineChat, isApiError, isConnectionError } from './chat';

function start(): WizmoniChatElement | null {
  const script = document.currentScript ?? document.querySelector('script[data-publishable-key]');
  if (!script) return null;
  const settings = readAttributes(script, { onlyData: true });
  if (!settings.bot) return null;
  const { chat: before } = (window as { Wizmoni?: { chat?: WizmoniChatElement | null } }).Wizmoni ?? {};
  if (before?.isConnected && before.options.bot === settings.bot) return before;
  const { target } = (script as HTMLElement).dataset;
  return createChat({ nonce: (script as HTMLElement).nonce, ...settings, apiUrl: settings.apiUrl ?? '', bot: settings.bot, publishableKey: settings.publishableKey ?? '', target });
}

defineChat();

/** The chat that the attributes of the script asked for. */
export const chat = start();
