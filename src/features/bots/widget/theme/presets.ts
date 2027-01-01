import type { ChatPreset } from '../../../../core/api/types';
import type { Rgb } from './colors';
import { hexOf, inkOn, mix, readable, rgbOf } from './colors';
import type { ChatTheme } from './tokens';
import { MONO, SERIF } from './tokens';

/** `face` looks around and shows what the bot is doing, `pill` is a button with words, `none` leaves opening to your own button. */
export type LauncherKind = 'face' | 'icon' | 'avatar' | 'pill' | 'none';

export interface PresetTheme {
  launcher: Exclude<LauncherKind, 'none' | 'avatar'>;
  /** Shapes, fonts and sizes, the same in light and dark. */
  shape: ChatTheme;
  light: ChatTheme;
  dark: ChatTheme;
}

const MIDNIGHT: ChatTheme = {
  accent: '#8FA8FF', accentText: '#0B1020', background: '#0B1020', text: '#E6ECFF', muted: '#9AA8D4', border: '#25304F', surface: '#121A32', raised: '#141D38',
  header: '#11182E', headerText: '#EAF0FF', launcher: 'radial-gradient(circle at 30% 22%, #33458A, #101833 72%)', launcherText: '#A9BCFF', botBubble: '#172040', userBubble: '#8FA8FF', userText: '#0B1020',
  positive: '#5FD39A', danger: '#FF9B9B', launcherShadow: '0 0 0 1px #2C3A66, 0 10px 34px -6px rgb(96 124 255 / .55)', shadow: '0 0 0 1px #1B2443, 0 24px 80px -20px rgb(4 8 24 / .8)',
};

const TERMINAL: ChatTheme = {
  accent: '#3DDC84', accentText: '#04140A', background: '#07110B', text: '#C8F7DA', muted: '#7FB897', border: '#1C3A29', surface: '#0C1A12', raised: '#0A1610',
  header: '#0C1A12', headerText: '#7CFFB2', launcher: '#07110B', launcherText: '#3DDC84', botBubble: '#0C1A12', userBubble: '#3DDC84', userText: '#04140A',
  positive: '#3DDC84', danger: '#FF8F8F', launcherShadow: '0 0 0 1px #2A5A3F, 0 8px 30px -6px rgb(61 220 132 / .4)', shadow: '0 0 0 1px #1C3A29, 0 24px 70px -20px rgb(0 0 0 / .8)',
};

const INK = '0 0 0';

export const PRESETS: Record<ChatPreset, PresetTheme> = {
  aurora: {
    launcher: 'face',
    shape: { radius: '24px' },
    light: { accent: '#5B4FE9', background: '#FFFFFF', text: '#1B1836', muted: '#625E80', border: '#E6E3F8', surface: '#F6F5FE', header: 'linear-gradient(120deg, #5B5BF6, #7C4DF0 55%, #0E7FA6)', headerText: '#FFFFFF', botBubble: '#F2F1FD', userBubble: 'linear-gradient(120deg, #5B5BF6, #7C4DF0)', userText: '#FFFFFF' },
    dark: { accent: '#A79BFF', accentText: '#14122B', background: '#14122B', text: '#ECEAFF', muted: '#A7A2CF', border: '#2F2B55', surface: '#1B1838', raised: '#1F1C3E', header: 'linear-gradient(120deg, #4C46D6, #6D3FE0 55%, #0B6A8C)', headerText: '#FFFFFF', botBubble: '#221F45', userBubble: 'linear-gradient(120deg, #5B5BF6, #7C4DF0)', userText: '#FFFFFF', positive: '#5FD39A', danger: '#FF9B9B' },
  },
  classic: {
    launcher: 'icon',
    shape: { radius: '16px' },
    light: { accent: '#1D4ED8', background: '#FFFFFF', text: '#0F172A', muted: '#526077', border: '#E2E8F0', surface: '#F6F8FB', header: '#1D4ED8', headerText: '#FFFFFF', botBubble: '#F1F4F9', userBubble: '#1D4ED8', userText: '#FFFFFF' },
    dark: { accent: '#8DB0FF', accentText: '#0B1224', background: '#0F172A', text: '#E8EEF9', muted: '#9FB0CC', border: '#2A3753', surface: '#162036', raised: '#1A2540', header: '#1B3FA8', headerText: '#FFFFFF', botBubble: '#1C2842', userBubble: '#2455D6', userText: '#FFFFFF', positive: '#5FD39A', danger: '#FF9B9B' },
  },
  minimal: {
    launcher: 'icon',
    shape: { radius: '14px', radiusBubble: '12px', headingWeight: '600', launcherSize: '54px', shadow: '0 1px 2px rgb(0 0 0 / .05), 0 20px 60px -20px rgb(0 0 0 / .25)' },
    light: { accent: '#111111', background: '#FFFFFF', text: '#111111', muted: '#666666', border: '#E5E5E5', surface: '#F7F7F7', header: '#FFFFFF', headerText: '#111111', launcher: '#111111', launcherText: '#FFFFFF', botBubble: '#FFFFFF', userBubble: '#111111', userText: '#FFFFFF' },
    dark: { accent: '#F5F5F5', accentText: '#111111', background: '#111111', text: '#F5F5F5', muted: '#A3A3A3', border: '#2C2C2C', surface: '#1A1A1A', raised: '#1A1A1A', header: '#111111', headerText: '#F5F5F5', launcher: '#F5F5F5', launcherText: '#111111', botBubble: '#111111', userBubble: '#F5F5F5', userText: '#111111', positive: '#5FD39A', danger: '#FF9B9B' },
  },
  midnight: { launcher: 'face', shape: { radius: '20px' }, light: MIDNIGHT, dark: MIDNIGHT },
  paper: {
    launcher: 'pill',
    shape: { radius: '6px', radiusBubble: '4px', radiusControl: '4px', radiusLauncher: '6px', font: SERIF, fontSize: '16px', lineHeight: '1.6', headingWeight: '600' },
    light: { accent: '#8A4B1F', background: '#FBF7EF', text: '#3B2A1A', muted: '#7A6248', border: '#E4D7C1', surface: '#F5EEE1', raised: '#FFFDF8', header: '#F3EADB', headerText: '#3B2A1A', launcher: '#8A4B1F', launcherText: '#FFF8EC', botBubble: '#F3EADB', userBubble: '#8A4B1F', userText: '#FFFFFF', shadow: `0 1px 0 #E4D7C1, 0 18px 50px -18px rgb(80 50 20 / .4)` },
    dark: { accent: '#E2A679', accentText: '#221A13', background: '#221A13', text: '#F2E6D3', muted: '#BBA58A', border: '#463729', surface: '#2A2018', raised: '#2C2219', header: '#2C2219', headerText: '#F2E6D3', launcher: '#D9986A', launcherText: '#221A13', botBubble: '#2C2219', userBubble: '#D9986A', userText: '#221A13', positive: '#8FC99A', danger: '#F5A08F' },
  },
  glass: {
    launcher: 'face',
    shape: { radius: '26px', blur: '24px' },
    light: { accent: '#0369A1', background: '#EDF2FF', canvas: 'linear-gradient(160deg, rgb(221 241 255 / .78), rgb(239 233 255 / .74) 60%, rgb(255 234 244 / .78))', text: '#0B2540', muted: '#46607C', border: 'rgb(11 37 64 / .12)', surface: 'rgb(255 255 255 / .45)', raised: 'rgb(255 255 255 / .82)', header: 'rgb(255 255 255 / .5)', headerText: '#0B2540', launcher: 'linear-gradient(150deg, rgb(255 255 255 / .92), rgb(196 226 255 / .78))', launcherText: '#0369A1', botBubble: 'rgb(255 255 255 / .72)', userBubble: '#0369A1', userText: '#FFFFFF', launcherShadow: 'inset 0 1px 1px rgb(255 255 255 / .9), 0 0 0 1px rgb(255 255 255 / .6), 0 12px 32px -8px rgb(3 60 110 / .45)' },
    dark: { accent: '#7DD3FC', accentText: '#06202F', background: '#142036', canvas: 'linear-gradient(160deg, rgb(13 30 52 / .82), rgb(34 24 60 / .78) 60%, rgb(52 20 44 / .82))', text: '#EAF4FF', muted: '#B4C6DC', border: 'rgb(255 255 255 / .16)', surface: 'rgb(255 255 255 / .07)', raised: 'rgb(30 44 70 / .9)', header: 'rgb(255 255 255 / .06)', headerText: '#EAF4FF', launcher: 'linear-gradient(150deg, rgb(70 100 150 / .85), rgb(20 34 60 / .85))', launcherText: '#BDE7FF', botBubble: 'rgb(255 255 255 / .1)', userBubble: '#38BDF8', userText: '#06202F', positive: '#5FD39A', danger: '#FFA8A8', launcherShadow: 'inset 0 1px 1px rgb(255 255 255 / .35), 0 0 0 1px rgb(255 255 255 / .18), 0 12px 32px -8px rgb(0 0 0 / .7)' },
  },
  candy: {
    launcher: 'face',
    shape: { radius: '28px', radiusBubble: '22px', radiusControl: '20px', headingWeight: '750', ease: 'cubic-bezier(.3, 1.6, .5, 1)' },
    light: { accent: '#BE185D', background: '#FFF7FC', text: '#4A1034', muted: '#8E3F6C', border: '#FBCFE8', surface: '#FFEDF7', raised: '#FFFFFF', header: 'linear-gradient(120deg, #DB2777, #C026D3)', headerText: '#FFFFFF', botBubble: '#FFE4F3', userBubble: '#BE185D', userText: '#FFFFFF' },
    dark: { accent: '#F9A8D4', accentText: '#2A0F22', background: '#2A0F22', text: '#FFE4F3', muted: '#D8A0C0', border: '#572446', surface: '#35142B', raised: '#3B1730', header: 'linear-gradient(120deg, #9D174D, #86198F)', headerText: '#FFFFFF', botBubble: '#42193A', userBubble: '#F472B6', userText: '#2A0F22', positive: '#7DDBA3', danger: '#FFB0A8' },
  },
  forest: {
    launcher: 'face',
    shape: { radius: '18px', radiusLauncher: '62% 38% 58% 42% / 48% 58% 42% 52%' },
    light: { accent: '#166534', background: '#F8FBF6', text: '#14301F', muted: '#4F6B57', border: '#CFE3CF', surface: '#EFF6ED', raised: '#FFFFFF', header: '#166534', headerText: '#FFFFFF', botBubble: '#E6F2E5', userBubble: '#166534', userText: '#FFFFFF' },
    dark: { accent: '#86D69B', accentText: '#0F1A13', background: '#0F1A13', text: '#E3F2E4', muted: '#9DB8A4', border: '#2A4032', surface: '#15231A', raised: '#18281E', header: '#14532D', headerText: '#FFFFFF', botBubble: '#1A2B20', userBubble: '#237A41', userText: '#FFFFFF', positive: '#86D69B', danger: '#FF9B9B' },
  },
  sunset: {
    launcher: 'face',
    shape: { radius: '22px' },
    light: { accent: '#C2410C', background: '#FFFAF6', text: '#431407', muted: '#8A4B32', border: '#FCD9C2', surface: '#FFF1E7', raised: '#FFFFFF', header: 'linear-gradient(120deg, #C2410C, #DB2777)', headerText: '#FFFFFF', botBubble: '#FFEFE4', userBubble: 'linear-gradient(120deg, #C2410C, #BE185D)', userText: '#FFFFFF' },
    dark: { accent: '#FDBA8C', accentText: '#241012', background: '#241012', text: '#FFE9DC', muted: '#D9A893', border: '#552A28', surface: '#2E1517', raised: '#33181A', header: 'linear-gradient(120deg, #9A3412, #9D174D)', headerText: '#FFFFFF', botBubble: '#3A1A1B', userBubble: 'linear-gradient(120deg, #C2410C, #BE185D)', userText: '#FFFFFF', positive: '#7DDBA3', danger: '#FFB0A8' },
  },
  terminal: { launcher: 'face', shape: { radius: '2px', radiusLauncher: '4px', radiusEye: '0', font: MONO, fontSize: '14px', lineHeight: '1.6', headingWeight: '600' }, light: TERMINAL, dark: TERMINAL },
  brutal: {
    launcher: 'pill',
    shape: { radius: '0', radiusLauncher: '0', radiusEye: '0', borderWidth: '3px', headingWeight: '850', ease: 'cubic-bezier(.3, 1.4, .5, 1)' },
    light: { accent: '#000000', accentText: '#FFD60A', background: '#FFFFFF', text: '#000000', muted: '#404040', border: '#000000', surface: '#FFF6C2', raised: '#FFFFFF', header: '#FFD60A', headerText: '#000000', botBubble: '#FFFFFF', userBubble: '#000000', userText: '#FFD60A', shadow: `8px 8px 0 rgb(${INK})`, launcherShadow: `5px 5px 0 rgb(${INK})` },
    dark: { accent: '#FFD60A', accentText: '#000000', background: '#111111', text: '#FFFFFF', muted: '#C4C4C4', border: '#FFFFFF', surface: '#262310', raised: '#1C1C1C', header: '#FFD60A', headerText: '#000000', botBubble: '#1C1C1C', userBubble: '#FFD60A', userText: '#000000', positive: '#5FD39A', danger: '#FF9B9B', shadow: '8px 8px 0 #FFFFFF', launcherShadow: '5px 5px 0 #FFFFFF' },
  },
  contrast: {
    launcher: 'pill',
    shape: { radius: '10px', borderWidth: '2px', fontSize: '17px', headingWeight: '750', shadow: '0 0 0 2px #FFFFFF', launcherShadow: '0 0 0 3px #FFFFFF' },
    light: { accent: '#0033CC', background: '#FFFFFF', text: '#000000', muted: '#333333', border: '#000000', surface: '#F0F0F0', header: '#000000', headerText: '#FFFFFF', headerEye: '#000000', botBubble: '#FFFFFF', userBubble: '#0033CC', userText: '#FFFFFF', positive: '#006622', danger: '#A30000' },
    dark: { accent: '#FFFF00', accentText: '#000000', background: '#000000', text: '#FFFFFF', muted: '#E0E0E0', border: '#FFFFFF', surface: '#1F1F1F', raised: '#000000', header: '#000000', headerText: '#FFFFFF', headerEye: '#000000', launcher: '#FFFFFF', launcherText: '#000000', botBubble: '#000000', userBubble: '#FFFF00', userText: '#000000', positive: '#7CFFA0', danger: '#FFB3B3' },
  },
};

export const PRESET_NAMES = Object.keys(PRESETS) as ChatPreset[];

/** These keep their own header and only take the color for what stands out. */
const QUIET: ReadonlySet<ChatPreset> = new Set(['minimal', 'midnight', 'paper', 'glass', 'terminal']);
const GRADIENT: ReadonlySet<ChatPreset> = new Set(['aurora', 'candy', 'sunset']);

/** What follows from a main color of your own: text on it stays readable, and so do links on the background. */
export function fromAccent(accent: string, color: Rgb | null, preset: ChatPreset, base: ChatTheme): ChatTheme {
  if (!color) return { accent, userBubble: accent, link: accent, ...(QUIET.has(preset) ? {} : { header: accent, launcher: accent }) };
  const ink = inkOn(color);
  const text = hexOf(ink);
  const link = hexOf(readable(color, rgbOf(base.background ?? '') ?? [255, 255, 255]));
  const fill = GRADIENT.has(preset) ? `linear-gradient(120deg, ${accent}, ${hexOf(mix(color, ink[0] > 128 ? [0, 0, 0] : [255, 255, 255], 0.22))})` : accent;
  return { accent, accentText: text, link, userBubble: fill, userText: text, launcher: fill, launcherText: text, ...(QUIET.has(preset) ? {} : { header: fill, headerText: text, ...(ink[0] > 128 ? {} : { headerEye: accent }) }) };
}
