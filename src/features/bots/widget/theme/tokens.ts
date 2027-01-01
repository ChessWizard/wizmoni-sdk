/** Every part of the look that can be changed. All are CSS values; what is left out follows from the others. */
export interface ChatTheme {
  /** Buttons and marks of the chat. */
  accent?: string;
  /** Text and icons on the accent. */
  accentText?: string;
  /** A plain color. The other colors are mixed from it, so give gradients and pictures to `canvas`. */
  background?: string;
  /** What is painted behind the messages: a color, a gradient or a picture. */
  canvas?: string;
  text?: string;
  /** Quieter text: times, hints and the line under the title. */
  muted?: string;
  border?: string;
  /** Fields and hovered rows. */
  surface?: string;
  /** What lies above the chat: the place to write in, menus and suggested questions. */
  raised?: string;
  header?: string;
  headerText?: string;
  /** The eyes of the face on the header. */
  headerEye?: string;
  launcher?: string;
  launcherText?: string;
  /** The eyes of the face on the button. */
  eye?: string;
  botBubble?: string;
  botText?: string;
  userBubble?: string;
  userText?: string;
  teamBubble?: string;
  teamText?: string;
  link?: string;
  /** Behind code. */
  code?: string;
  codeText?: string;
  positive?: string;
  danger?: string;
  focus?: string;
  /** What dims the page behind a pop-up. */
  backdrop?: string;
  font?: string;
  fontHeading?: string;
  fontMono?: string;
  fontSize?: string;
  lineHeight?: string;
  headingWeight?: string;
  letterSpacing?: string;
  radius?: string;
  radiusBubble?: string;
  radiusControl?: string;
  radiusLauncher?: string;
  radiusEye?: string;
  borderWidth?: string;
  width?: string;
  height?: string;
  /** The size of the window after a click on its larger button. */
  widthLarge?: string;
  heightLarge?: string;
  launcherSize?: string;
  /** How far the closed chat stays from the edges of the page. */
  offset?: string;
  /** The space between things; smaller is denser. */
  gap?: string;
  shadow?: string;
  launcherShadow?: string;
  /** Blurs the page behind a see-through chat. */
  blur?: string;
  /** Drawn faintly over the canvas. */
  pattern?: string;
  /** How long movements take, as a factor: 0 is none, 2 is twice as long. */
  speed?: string;
  ease?: string;
  /** The z-index of the chat. */
  layer?: string;
}

export type ThemeToken = keyof ChatTheme;

const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji'";
export const SERIF = "ui-serif, 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Noto Serif', serif";
export const MONO = "ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, Consolas, 'Liberation Mono', monospace";

const over = (share: number, color = 'text') => `color-mix(in srgb, var(--${color}) ${share}%, var(--background))`;

export const DEFAULTS: Required<ChatTheme> = {
  accent: '#5B4FE9',
  accentText: '#FFFFFF',
  background: '#FFFFFF',
  canvas: 'var(--background)',
  text: '#1B1836',
  muted: over(66),
  border: over(13),
  surface: over(5),
  raised: 'var(--background)',
  header: 'var(--accent)',
  headerText: 'var(--accent-text)',
  headerEye: 'color-mix(in srgb, var(--accent) 46%, #15112E)',
  launcher: 'var(--header)',
  launcherText: 'var(--header-text)',
  eye: 'var(--launcher-text)',
  botBubble: over(8, 'accent'),
  botText: 'var(--text)',
  userBubble: 'var(--accent)',
  userText: 'var(--accent-text)',
  teamBubble: over(12, 'positive'),
  teamText: 'var(--text)',
  link: 'var(--accent)',
  code: over(6),
  codeText: 'var(--text)',
  positive: '#13773A',
  danger: '#B91C1C',
  focus: 'var(--link)',
  backdrop: 'rgb(16 14 32 / .45)',
  font: SANS,
  fontHeading: 'var(--font)',
  fontMono: MONO,
  fontSize: '15px',
  lineHeight: '1.5',
  headingWeight: '650',
  letterSpacing: 'normal',
  radius: '20px',
  radiusBubble: 'min(var(--radius), 18px)',
  radiusControl: 'min(var(--radius), 14px)',
  radiusLauncher: '50%',
  radiusEye: '99px',
  borderWidth: '1px',
  width: '404px',
  height: '680px',
  widthLarge: '680px',
  heightLarge: '100dvh',
  launcherSize: '60px',
  offset: '20px',
  gap: '16px',
  shadow: '0 2px 6px rgb(18 14 46 / .06), 0 14px 36px -10px rgb(18 14 46 / .2), 0 36px 90px -28px rgb(18 14 46 / .36)',
  launcherShadow: '0 2px 6px rgb(18 14 46 / .16), 0 12px 28px -8px rgb(18 14 46 / .4)',
  blur: '0px',
  pattern: 'none',
  speed: '1',
  ease: 'cubic-bezier(.2, .9, .25, 1)',
  layer: '2147483000',
};

export const THEME_TOKENS = Object.keys(DEFAULTS) as ThemeToken[];

export const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const OURS: ReadonlySet<string> = new Set(THEME_TOKENS.map(kebab));

/** A page may have variables with the names of ours. In what it gives us, `var(--accent)` means its own. */
export const ofPage = (value: string, isMeant: (name: string) => boolean = (name) => OURS.has(name)) => value.replace(/var\(\s*--([\w-]+)/g, (found, name: string) => (isMeant(name) ? `var(--wz-page-${name}` : found));

/** The rule that keeps those variables of the page at hand, under a name the chat does not use itself. */
export function pageRule(theme: ChatTheme): string {
  const names = new Set(THEME_TOKENS.flatMap((token) => [...(theme[token] ?? '').matchAll(/--wz-page-([\w-]+)/g)].map(([, name = '']) => name)));
  return names.size ? `:host{${[...names].map((name) => `--wz-page-${name}:var(--${name})`).join(';')}}` : '';
}

/** The variables of the chat. Each one first looks for the `--wz-…` a page may have set, so your own CSS always wins. */
export function variables(theme: ChatTheme): [string, string][] {
  return THEME_TOKENS.map((token) => [`--${kebab(token)}`, `var(--wz-${kebab(token)}, ${theme[token] || DEFAULTS[token]})`]);
}
