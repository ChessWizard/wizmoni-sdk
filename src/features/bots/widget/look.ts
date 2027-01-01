import type { ChatAvatarFit, ChatAvatarShape, ChatConfig, ChatCorner, ChatDevices, ChatDragPart, ChatLauncherMotion, ChatLayout, ChatMode, ChatOpening, ChatPiece, ChatPlaceMemory, ChatPreset, ChatSnap } from '../../../core/api/types';
import type { ChatItem } from '../chat/state';
import type { Spot } from './room';
import { readPlace } from './room';
import type { ChatTexts } from './texts';
import { hexOf, resolveColor } from './theme/colors';
import type { LauncherKind } from './theme/presets';
import { PRESETS, PRESET_NAMES, fromAccent } from './theme/presets';
import type { ChatTheme } from './theme/tokens';
import { kebab, ofPage } from './theme/tokens';

/** Draws a message yourself. Return an element of your page, or null to keep the usual look. */
export type RenderMessage = (message: ChatItem) => HTMLElement | null | undefined;

/** How the chat looks and where it is. What you leave out comes from the console. */
export interface ChatLook {
  /** `bubble` in a corner, `popup` in the middle, `sidebar` along the side, `bar` to ask from, `inline` inside your page or `page` as a page of its own. */
  layout?: ChatLayout;
  preset?: ChatPreset;
  /** `auto` follows the page: light on a light page, dark on a dark one. */
  mode?: ChatMode;
  /** Your main color, in any form CSS knows. What stands on it stays readable. */
  accent?: string;
  /** Changes single parts of the theme. */
  theme?: ChatTheme;
  /** CSS for the inside of the chat. The parts are named, for example `[part~="header"]`. */
  css?: string;
  /** The address of a CSS file for the inside of the chat. */
  stylesheet?: string;
  corner?: ChatCorner;
  /** A place of its own instead of a corner: from the left and from the top of the page, such as `85% 40%`. */
  position?: string;
  /** People can drag the chat anywhere on the page. It stays where they leave it. */
  draggable?: boolean;
  /** What they can drag: the button that opens the chat, its window, or both. */
  dragPart?: ChatDragPart;
  /** Where the button goes when they let go: it stays there, moves to the left or right `side`, to the nearest `edge`, or to the nearest `corner`. */
  snap?: ChatSnap;
  /** How long a place people chose counts: on every visit, in this tab, or only until they leave the page. */
  rememberPlace?: ChatPlaceMemory;
  /** People can change the size of the window by pulling its corner. */
  resizable?: boolean;
  /** What opens the chat. `none` shows nothing: open it with `data-wizmoni-open` or `open()`. */
  launcher?: LauncherKind;
  /** The words on a `pill`. */
  launcherLabel?: string;
  /** Draws attention to the closed chat. */
  launcherMotion?: ChatLauncherMotion;
  title?: string;
  subtitle?: string;
  /** Your logo instead of the face: a picture, a GIF, an animated picture or a short film (MP4 or WebM). */
  avatarUrl?: string;
  /** Another one for the button that opens the chat. */
  launcherUrl?: string;
  /** Another one while the bot thinks and writes. */
  avatarBusyUrl?: string;
  /** Whether the picture fills its shape or is shown whole. */
  avatarFit?: ChatAvatarFit;
  /** The shape of the button and the picture. `free` shows the picture as it is, without a button around it. */
  avatarShape?: ChatAvatarShape;
  /** A picture behind the messages. */
  backgroundUrl?: string;
  /** How the window appears. */
  opening?: ChatOpening;
  /** Parts of the chat you do not want to show. */
  hide?: readonly ChatPiece[];
  /** Questions to start with. */
  starters?: readonly string[];
  /** An invitation beside the closed chat; false for none. */
  teaser?: string | false;
  /** When it appears, in milliseconds. 4000 when left out. */
  teaserAfterMs?: number;
  /** Opens by itself after this many milliseconds, once in a tab and never on phones. 0 for not at all. */
  openAfterMs?: number;
  /** Where the chat is shown at all: on every device, only on large screens, or only on phones. */
  devices?: ChatDevices;
  /** The pages it is shown on, such as `/help/*`. With `!` in front: every page but this one. */
  pages?: readonly string[];
  /** Open with Ctrl K or ⌘ K. On for the layout `bar`. */
  shortcut?: boolean;
  /** Offer to ask about text the person selects on the page. */
  selection?: boolean;
  /** A soft tone when an answer arrives while nobody is looking. */
  sound?: boolean;
  /** Where people sign in, for bots that only talk with people you know. */
  signInUrl?: string;
  privacyUrl?: string;
  /** Your own words instead of the built-in ones. */
  texts?: Partial<ChatTexts>;
  renderMessage?: RenderMessage;
}

export interface FullLook extends Required<Omit<ChatLook, 'mode' | 'accent' | 'texts' | 'renderMessage' | 'teaser' | 'launcherLabel' | 'position'>> {
  dark: boolean;
  /** The main color is not the one of the preset. */
  hasOwnAccent: boolean;
  /** Where the closed chat starts when that is not a corner. */
  place: Spot | null;
  teaser: string;
  launcherLabel: string;
  renderMessage: RenderMessage | undefined;
}

const LAYOUTS: readonly ChatLayout[] = ['bubble', 'popup', 'sidebar', 'bar', 'inline', 'page'];
const CORNERS: readonly ChatCorner[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
const LAUNCHERS: readonly LauncherKind[] = ['face', 'icon', 'avatar', 'pill', 'none'];
const SNAPS: readonly ChatSnap[] = ['none', 'side', 'edge', 'corner'];
const DRAG_PARTS: readonly ChatDragPart[] = ['both', 'button', 'window'];
const MEMORIES: readonly ChatPlaceMemory[] = ['always', 'tab', 'never'];
const FITS: readonly ChatAvatarFit[] = ['cover', 'contain'];
const SHAPES: Readonly<Record<ChatAvatarShape, string>> = { theme: '', circle: '50%', rounded: '28%', square: '0px', free: '' };
const MOTIONS: readonly ChatLauncherMotion[] = ['none', 'float', 'pulse', 'bounce', 'wiggle'];
const OPENINGS: readonly ChatOpening[] = ['grow', 'slide', 'fade', 'none'];
const DEVICES: readonly ChatDevices[] = ['all', 'desktop', 'phone'];
const PIECES: readonly ChatPiece[] = ['header', 'face', 'size', 'menu', 'close', 'time', 'copy', 'badge'];
const SIZES: Partial<Record<ChatLayout, ChatTheme>> = { popup: { width: '560px', widthLarge: '920px' }, bar: { width: '640px', height: '620px', widthLarge: '920px' } };
const warned = new Set<string>();

function warnOnce(text: string): void {
  if (!warned.has(text)) console.warn(`[wizmoni] ${text}`);
  warned.add(text);
}

function known<T extends string>(what: string, names: readonly T[], wanted: string | undefined): T | undefined {
  if (!wanted || (names as readonly string[]).includes(wanted)) return (wanted || undefined) as T | undefined;
  warnOnce(`There is no ${what} called "${wanted}". There is ${names.join(', ')}.`);
  return undefined;
}

function placed(position: string | undefined): Spot | null {
  const spot = position ? readPlace(position) : null;
  if (position && !spot) warnOnce(`"${position}" is no position. Write it like "85% 40%": from the left and from the top.`);
  return spot;
}

export const isEmbedded = (layout: ChatLayout) => layout === 'inline' || layout === 'page';

export function layoutOf(config: ChatConfig | null, options: ChatLook): ChatLayout {
  return known('layout', LAYOUTS, options.layout) ?? known('layout', LAYOUTS, config?.appearance.layout) ?? 'bubble';
}

export function fullLook(config: ChatConfig | null, options: ChatLook, dark: boolean, near: HTMLElement | ShadowRoot): FullLook {
  const shown = config?.appearance;
  /** What the page says, else what the console says, else the usual. */
  const pick = <T extends string>(what: string, names: readonly T[], own: T | undefined, kept: T | '' | undefined, usual: T): T => known(what, names, own) ?? known(what, names, kept) ?? usual;
  const preset = known('preset', PRESET_NAMES, options.preset) ?? known('preset', PRESET_NAMES, shown?.preset) ?? 'aurora';
  const base = PRESETS[preset];
  const layout = layoutOf(config, options);
  const accent = options.accent || options.theme?.accent || shown?.accent;
  const colors = base[dark ? 'dark' : 'light'];
  const plain = (color: string) => resolveColor(color, near, dark ? 'dark' : 'light');
  const ground = options.theme?.background ? plain(options.theme.background) : null;
  const own: ChatTheme = accent ? fromAccent(ofPage(accent), plain(accent), preset, ground ? { ...colors, background: hexOf(ground) } : colors) : {};
  const launcher = pick('launcher', LAUNCHERS, options.launcher, shown?.launcher, base.launcher);
  const avatarShape = pick('avatarShape', Object.keys(SHAPES) as ChatAvatarShape[], options.avatarShape, shown?.avatarShape, 'theme');
  const given = Object.entries((options.theme ?? {}) as Record<string, string | undefined>).map(([token, value]) => [token, token === 'accent' ? own.accent : value && ofPage(value, (name) => name === kebab(token))] as const);
  const theme: ChatTheme = { ...SIZES[layout], ...base.shape, ...colors, ...own, ...Object.fromEntries(given) };
  if (SHAPES[avatarShape]) theme.radiusLauncher = SHAPES[avatarShape];
  if (launcher === 'pill' && (theme.radiusLauncher ?? '%').endsWith('%')) theme.radiusLauncher = '99px';
  return {
    layout,
    preset,
    dark,
    hasOwnAccent: Boolean(accent),
    theme,
    css: options.css ?? '',
    stylesheet: options.stylesheet ?? '',
    corner: pick('corner', CORNERS, options.corner, shown?.corner, 'bottom-right'),
    place: placed(options.position ?? (options.corner ? '' : shown?.position)),
    draggable: options.draggable ?? shown?.draggable ?? false,
    dragPart: pick('dragPart', DRAG_PARTS, options.dragPart, shown?.dragPart, 'both'),
    snap: pick('snap', SNAPS, options.snap, shown?.snap, 'none'),
    rememberPlace: pick('rememberPlace', MEMORIES, options.rememberPlace, shown?.rememberPlace, 'always'),
    resizable: options.resizable ?? shown?.resizable ?? false,
    launcher,
    launcherLabel: options.launcherLabel ?? shown?.launcherLabel ?? '',
    launcherMotion: pick('launcherMotion', MOTIONS, options.launcherMotion, shown?.launcherMotion, 'none'),
    title: options.title || shown?.title || config?.bot.name || '',
    subtitle: options.subtitle ?? shown?.subtitle ?? '',
    avatarUrl: options.avatarUrl ?? shown?.avatarUrl ?? '',
    launcherUrl: options.launcherUrl ?? shown?.launcherUrl ?? '',
    avatarBusyUrl: options.avatarBusyUrl ?? shown?.avatarBusyUrl ?? '',
    avatarFit: pick('avatarFit', FITS, options.avatarFit, shown?.avatarFit, 'cover'),
    avatarShape,
    backgroundUrl: options.backgroundUrl ?? shown?.backgroundUrl ?? '',
    opening: pick('opening', OPENINGS, options.opening, shown?.opening, 'grow'),
    hide: (options.hide ?? shown?.hide ?? []).filter((piece) => known('piece to hide', PIECES, piece)),
    starters: options.starters ?? config?.starters ?? [],
    teaser: options.teaser === false ? '' : (options.teaser ?? shown?.teaser ?? ''),
    teaserAfterMs: options.teaserAfterMs ?? 4_000,
    openAfterMs: options.openAfterMs ?? shown?.openAfterMs ?? 0,
    devices: pick('devices', DEVICES, options.devices, shown?.devices, 'all'),
    pages: options.pages ?? shown?.pages ?? [],
    shortcut: options.shortcut ?? layout === 'bar',
    selection: options.selection ?? false,
    sound: options.sound ?? false,
    signInUrl: options.signInUrl ?? '',
    privacyUrl: options.privacyUrl ?? config?.privacyUrl ?? '',
    renderMessage: options.renderMessage,
  };
}
