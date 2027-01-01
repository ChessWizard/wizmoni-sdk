import type { ChatCorner, ChatLayout, ChatMode, ChatPreset, ChatSettings, ChatTheme, LauncherKind } from '@wizmoni/sdk/chat';
import { LANGUAGES, PRESET_NAMES } from '@wizmoni/sdk/chat';

export const LAYOUTS: readonly ChatLayout[] = ['bubble', 'popup', 'sidebar', 'bar', 'inline', 'page'];
export const MODES: readonly ChatMode[] = ['auto', 'light', 'dark'];
export const LAUNCHERS: readonly LauncherKind[] = ['face', 'icon', 'pill', 'avatar', 'none'];
export const CORNERS: readonly ChatCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
export const SNAPS = ['none', 'side', 'edge', 'corner'] as const;
export const DRAG_PARTS = ['both', 'button', 'window'] as const;
export const MOTIONS = ['none', 'float', 'pulse', 'bounce', 'wiggle'] as const;
export const SHAPES = ['theme', 'circle', 'rounded', 'square', 'free'] as const;
export const LOCALES = Object.keys(LANGUAGES);

export const FONTS = {
  sans: 'system-ui, sans-serif',
  serif: "ui-serif, Georgia, 'Times New Roman', serif",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Quicksand, 'Varela Round', system-ui, sans-serif",
  mono: 'ui-monospace, Menlo, Consolas, monospace',
} as const;

/** The parts of a theme that have a slider: from, to, step and the unit. */
export const SLIDERS = {
  radius: [0, 36, 1, 'px'],
  fontSize: [13, 19, 0.5, 'px'],
  gap: [8, 24, 1, 'px'],
  width: [320, 560, 4, 'px'],
  height: [460, 760, 10, 'px'],
  launcherSize: [44, 84, 2, 'px'],
  speed: [0, 2.5, 0.1, ''],
} as const satisfies Partial<Record<keyof ChatTheme, readonly [number, number, number, string]>>;

export type Slider = keyof typeof SLIDERS;
export type FontName = keyof typeof FONTS;

export interface Look {
  preset: ChatPreset;
  layout: ChatLayout;
  mode: ChatMode;
  /** Empty: the color of the theme. */
  accent: string;
  /** Empty: what the theme uses. */
  launcher: LauncherKind | '';
  launcherMotion: (typeof MOTIONS)[number];
  avatarShape: (typeof SHAPES)[number];
  corner: ChatCorner;
  /** Empty: in the corner. */
  position: string;
  draggable: boolean;
  dragPart: (typeof DRAG_PARTS)[number];
  snap: (typeof SNAPS)[number];
  resizable: boolean;
  locale: string;
  font: FontName | '';
  sizes: Partial<Record<Slider, number>>;
}

export const START: Look = { preset: 'aurora', layout: 'bubble', mode: 'auto', accent: '', launcher: '', launcherMotion: 'none', avatarShape: 'theme', corner: 'bottom-right', position: '', draggable: false, dragPart: 'both', snap: 'none', resizable: false, locale: '', font: '', sizes: {} };

const isSlider = (name: string): name is Slider => Object.hasOwn(SLIDERS, name);

export function toQuery(look: Look): string {
  const query = new URLSearchParams();
  const { sizes, ...plain } = look;
  for (const [name, value] of Object.entries(plain)) if (value !== START[name as keyof Look]) query.set(name, String(value));
  for (const [name, value] of Object.entries(sizes)) query.set(name, String(value));
  return query.toString();
}

export function fromQuery(search: string): Look {
  const query = new URLSearchParams(search);
  const one = <T extends string>(name: string, known: readonly T[], other: T): T => known.find((value) => value === query.get(name)) ?? other;
  const sizes: Look['sizes'] = {};
  for (const [name, value] of query) {
    if (!isSlider(name) || !Number.isFinite(Number(value))) continue;
    const [low, high] = SLIDERS[name];
    sizes[name] = Math.min(high, Math.max(low, Number(value)));
  }
  return {
    preset: one('preset', PRESET_NAMES, START.preset),
    layout: one('layout', LAYOUTS, START.layout),
    mode: one('mode', MODES, START.mode),
    accent: /^#[0-9a-f]{6}$/i.test(query.get('accent') ?? '') ? (query.get('accent') as string) : '',
    launcher: one<LauncherKind | ''>('launcher', LAUNCHERS, ''),
    launcherMotion: one('launcherMotion', MOTIONS, 'none'),
    avatarShape: one('avatarShape', SHAPES, 'theme'),
    corner: one('corner', CORNERS, START.corner),
    position: /^\d{1,3}% \d{1,3}%$/.test(query.get('position') ?? '') ? (query.get('position') as string) : '',
    draggable: query.get('draggable') === 'true',
    dragPart: one('dragPart', DRAG_PARTS, 'both'),
    snap: one('snap', SNAPS, 'none'),
    resizable: query.get('resizable') === 'true',
    locale: one('locale', LOCALES, ''),
    font: one<FontName | ''>('font', Object.keys(FONTS) as FontName[], ''),
    sizes,
  };
}

export function themeOf({ font, sizes }: Look): ChatTheme {
  const theme: ChatTheme = font ? { font: FONTS[font] } : {};
  for (const [name, value] of Object.entries(sizes) as [Slider, number][]) theme[name] = `${value}${SLIDERS[name][3]}`;
  return theme;
}

/** Where the picture of the page that copies the code would be. */
const PICTURE = 'https://shop.example.com/logo.svg';

/** Only what differs from a chat nobody has changed. */
export function settingsOf(look: Look): Partial<ChatSettings> {
  const { preset, layout, mode, accent, launcher, launcherMotion, avatarShape, corner, position, draggable, dragPart, snap, resizable, locale } = look;
  const theme = themeOf(look);
  const floats = layout !== 'inline' && layout !== 'page';
  const closed: Partial<ChatSettings> = {
    ...(launcher ? { launcher } : {}),
    ...(launcher === 'avatar' ? { avatarUrl: PICTURE, ...(avatarShape === 'theme' ? {} : { avatarShape }) } : {}),
    ...(launcherMotion === 'none' ? {} : { launcherMotion }),
    ...(position ? { position } : corner === START.corner ? {} : { corner }),
    ...(draggable ? { draggable, ...(dragPart === 'both' ? {} : { dragPart }), ...(snap === 'none' ? {} : { snap }) } : {}),
    ...(resizable ? { resizable } : {}),
  };
  return {
    preset,
    ...(layout === 'bubble' ? {} : { layout }),
    ...(mode === 'auto' ? {} : { mode }),
    ...(accent ? { accent } : {}),
    ...(floats ? closed : {}),
    ...(locale ? { locale } : {}),
    ...(Object.keys(theme).length ? { theme } : {}),
  };
}

export const WAYS = ['script', 'npm', 'react', 'tag', 'css'] as const;
export type Way = (typeof WAYS)[number];

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const quoted = (value: unknown) => (typeof value === 'string' ? `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(value));
const escaped = (value: unknown) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const FACTS = { apiUrl: 'https://wizmoni.example.com', bot: 'YOUR_BOT_ID', publishableKey: 'wzpk_YOUR_KEY' };

function attributesOf({ theme = {}, ...plain }: Partial<ChatSettings>, prefix: string): string[] {
  const own = (name: string) => (prefix || name === 'draggable' ? 'data-' : '') + kebab(name);
  return [...Object.entries({ ...FACTS, ...plain }).map(([name, value]) => (value === true ? own(name) : `${own(name)}="${escaped(value)}"`)), ...Object.entries(theme).map(([token, value]) => `${prefix}theme-${kebab(token)}="${escaped(value)}"`)];
}

function propertiesOf({ theme, ...plain }: Partial<ChatSettings>): string[] {
  return [...Object.entries({ ...FACTS, ...plain }).map(([name, value]) => `${name}: ${quoted(value)},`), ...(theme ? [`theme: { ${Object.entries(theme).map(([token, value]) => `${token}: ${quoted(value)}`).join(', ')} },`] : [])];
}

function propsOf({ theme, ...plain }: Partial<ChatSettings>): string[] {
  return [...Object.entries({ ...FACTS, ...plain }).map(([name, value]) => (value === true ? name : `${name}="${escaped(value)}"`)), ...(theme ? [`theme={{ ${Object.entries(theme).map(([token, value]) => `${token}: ${quoted(value)}`).join(', ')} }}`] : [])];
}

const inside = (lines: readonly string[], by: number) => lines.map((line) => `${' '.repeat(by)}${line}`);

const SCRIPT = 'https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js';

/** The code for this look, to copy. */
export function codeOf(way: Way, look: Look): string {
  const settings = settingsOf(look);
  switch (way) {
    case 'script':
      return ['<script', '  async', `  src="${SCRIPT}"`, ...inside(attributesOf(settings, 'data-'), 2), '></script>'].join('\n');
    case 'npm':
      return ["import { createChat } from '@wizmoni/sdk/chat';", '', 'createChat({', ...inside(propertiesOf(settings), 2), '});'].join('\n');
    case 'react':
      return ["import { WizmoniChat } from '@wizmoni/sdk/react';", '', 'export function SupportChat() {', '  return (', '    <WizmoniChat', ...inside(propsOf(settings), 6), '    />', '  );', '}'].join('\n');
    case 'tag':
      return [`<script async src="${SCRIPT}"></script>`, '', '<wizmoni-chat', ...inside(attributesOf(settings, ''), 2), '></wizmoni-chat>'].join('\n');
    case 'css': {
      const theme = { ...(look.accent ? { accent: look.accent } : {}), ...themeOf(look) };
      const lines = Object.entries(theme).map(([token, value]) => `--wz-${kebab(token)}: ${value};`);
      return ['wizmoni-chat {', ...inside(lines.length ? lines : ['--wz-accent: #0f766e;', '--wz-radius: 12px;'], 2), '}'].join('\n');
    }
  }
}
