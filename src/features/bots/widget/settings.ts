import type { ChatClient, ChatClientOptions } from '../chat/client';
import type { ChatTheme, ThemeToken } from './theme/tokens';
import { THEME_TOKENS, kebab } from './theme/tokens';
import type { WidgetSettings } from './widget';

export interface ChatSettings extends WidgetSettings, ChatClientOptions {
  /** A chat you already have, for example from `useChat()`. It takes the place of `apiUrl`, `bot` and `publishableKey`. */
  client?: ChatClient;
}

type Kind = 'text' | 'flag' | 'number' | 'list' | 'json' | 'teaser';

const KINDS = {
  apiUrl: 'text',
  bot: 'text',
  publishableKey: 'text',
  sessionUrl: 'text',
  name: 'text',
  locale: 'text',
  page: 'flag',
  remember: 'flag',
  resumeHours: 'number',
  layout: 'text',
  preset: 'text',
  mode: 'text',
  accent: 'text',
  corner: 'text',
  position: 'text',
  draggable: 'flag',
  dragPart: 'text',
  snap: 'text',
  rememberPlace: 'text',
  resizable: 'flag',
  launcher: 'text',
  launcherLabel: 'text',
  launcherMotion: 'text',
  title: 'text',
  subtitle: 'text',
  avatarUrl: 'text',
  launcherUrl: 'text',
  avatarBusyUrl: 'text',
  avatarFit: 'text',
  avatarShape: 'text',
  backgroundUrl: 'text',
  opening: 'text',
  hide: 'list',
  starters: 'list',
  teaser: 'teaser',
  teaserAfterMs: 'number',
  openAfterMs: 'number',
  devices: 'text',
  pages: 'list',
  shortcut: 'flag',
  selection: 'flag',
  sound: 'flag',
  signInUrl: 'text',
  privacyUrl: 'text',
  texts: 'json',
  css: 'text',
  stylesheet: 'text',
  open: 'flag',
  nonce: 'text',
} as const satisfies Partial<Record<keyof ChatSettings, Kind>>;

type Kebab<Name extends string> = Name extends `${infer First}${infer Rest}` ? `${First extends Lowercase<First> ? First : `-${Lowercase<First>}`}${Kebab<Rest>}` : '';

/** What can be written on `<wizmoni-chat>`. Every name also works with `data-` in front, `title` and `draggable` only that way. */
export type ChatAttributes = { [Option in Exclude<keyof typeof KINDS, 'title' | 'draggable'> as Kebab<Option>]?: string | number | boolean } & { [Token in `theme-${Kebab<ThemeToken>}`]?: string };

const NAMES = new Map(Object.keys(KINDS).map((option) => [kebab(option), option as keyof typeof KINDS]));
const TOKENS = new Map(THEME_TOKENS.map((token) => [`theme-${kebab(token)}`, token]));

/** HTML gives these a meaning of its own on every element, so here they only count as `data-title` and `data-draggable`. */
const TAKEN = new Set(['title', 'draggable']);

export const OBSERVED: readonly string[] = [...NAMES.keys(), ...TOKENS.keys()].flatMap((name) => (TAKEN.has(name) ? [`data-${name}`] : [name, `data-${name}`])).concat('lang');

const isOn = (value: string) => !/^(?:false|off|no|0)$/i.test(value.trim());

function read(kind: Kind, value: string, name: string): unknown {
  switch (kind) {
    case 'flag':
      return isOn(value);
    case 'number':
      return Number.isFinite(Number(value)) ? Number(value) : undefined;
    case 'list':
      return value.split('|').map((item) => item.trim()).filter(Boolean);
    case 'teaser':
      return isOn(value) ? value : false;
    case 'json':
      try {
        return JSON.parse(value) as unknown;
      } catch {
        console.warn(`[wizmoni] ${name} is not valid JSON.`);
        return undefined;
      }
    default:
      return value;
  }
}

/** Reads what an element says about the chat: `data-layout="bar"` or, on `<wizmoni-chat>`, also `layout="bar"`. */
export function readAttributes(element: Element, { onlyData = false } = {}): Partial<ChatSettings> {
  const found: Record<string, unknown> = {};
  const theme: ChatTheme = {};
  for (const { name: written, value: said } of element.attributes) {
    const value = written === 'nonce' ? (element as HTMLElement).nonce || said : said;
    if (written === 'lang' && !onlyData) {
      if (value) found.locale ??= value;
      continue;
    }
    const isData = written.startsWith('data-');
    const name = isData ? written.slice(5) : written;
    if (!isData && (onlyData || TAKEN.has(name))) continue;
    const option = NAMES.get(name);
    const token = TOKENS.get(name);
    if (option) {
      const next = read(KINDS[option], value, written);
      if (next !== undefined && next !== '') found[option] = next;
    } else if (token && value) theme[token] = value;
  }
  return { ...found, ...(Object.keys(theme).length ? { theme } : {}) };
}

/** Attributes go over options, and single parts of a theme over the theme they belong to. */
export function together(options: Partial<ChatSettings>, attributes: Partial<ChatSettings>): Partial<ChatSettings> {
  return { ...options, ...attributes, theme: { ...options.theme, ...attributes.theme }, texts: { ...options.texts, ...attributes.texts } };
}
