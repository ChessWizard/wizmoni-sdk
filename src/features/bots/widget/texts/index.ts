import { pageLanguage } from '../../chat/surroundings';
import { ar } from './ar';
import { de } from './de';
import type { ChatTexts, TextKey } from './en';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { tr } from './tr';

export type { ChatTexts, TextKey };

export const LANGUAGES = { en, tr, de, fr, es, ar } as const;

const RIGHT_TO_LEFT = /^(?:ar|fa|he|iw|ur|ps|sd|ug|yi|ckb|dv)\b/i;

export interface Words {
  /** The language in use, such as `tr`; of the page or the person, also when the chat has no texts in it. */
  locale: string;
  direction: 'ltr' | 'rtl';
  say(key: TextKey, values?: Record<string, string | number>): string;
}

const base = (locale: string) => locale.toLowerCase().split(/[-_]/)[0] ?? '';

/** Finds the language: the one you ask for, else the page's, else the bot's, else English. Your own texts go first. */
export function wordsOf({ locale, bot = '', texts = {} }: { locale?: string; bot?: string; texts?: Partial<ChatTexts> }): Words {
  const wanted = [locale, pageLanguage(), bot].filter((item): item is string => Boolean(item));
  const complete = Object.keys(texts).length >= Object.keys(en).length ? wanted[0] : undefined;
  const chosen = complete ?? wanted.find((item) => base(item) in LANGUAGES) ?? 'en';
  const known = LANGUAGES[base(chosen) as keyof typeof LANGUAGES] ?? en;
  return {
    locale: chosen,
    direction: RIGHT_TO_LEFT.test(chosen) ? 'rtl' : 'ltr',
    say: (key, values = {}) => (texts[key] ?? known[key]).replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole)),
  };
}
