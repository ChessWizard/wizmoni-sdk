import { describe, expect, it } from 'vitest';
import type { Rgb } from '../src/features/bots/widget/theme/colors';
import { contrast, hexOf, inkOn, readable, rgbOf } from '../src/features/bots/widget/theme/colors';
import { PRESETS, PRESET_NAMES, fromAccent } from '../src/features/bots/widget/theme/presets';
import type { ChatTheme } from '../src/features/bots/widget/theme/tokens';
import { DEFAULTS, ofPage, pageRule, variables } from '../src/features/bots/widget/theme/tokens';

const colorsIn = (value: string, under: Rgb): Rgb[] =>
  [...value.matchAll(/#[0-9A-Fa-f]{6}|rgb\((\d+) (\d+) (\d+)(?: \/ (\.?\d+))?\)/g)].map((found) => {
    if (found[0].startsWith('#')) return rgbOf(found[0]) as Rgb;
    const alpha = Number(found[4] ?? 1);
    return [1, 2, 3].map((index) => Number(found[index]) * alpha + (under[index - 1] as number) * (1 - alpha)) as unknown as Rgb;
  });

function worst(text: string, behind: string, under: Rgb): number {
  const texts = colorsIn(text, under);
  const fills = colorsIn(behind, under);
  expect(texts.length * fills.length, `${text} on ${behind}`).toBeGreaterThan(0);
  return Math.min(...texts.flatMap((one) => fills.map((other) => contrast(one, other))));
}

describe.each(PRESET_NAMES)('the theme %s', (name) => {
  describe.each(['light', 'dark'] as const)('in %s', (mode) => {
    const theme: ChatTheme = { ...PRESETS[name].shape, ...PRESETS[name][mode] };
    const under = rgbOf(theme.background as string) as Rgb;
    const get = (token: keyof ChatTheme, instead?: keyof ChatTheme) => (theme[token] ?? (instead ? theme[instead] : undefined) ?? DEFAULTS[token]);
    const least = name === 'contrast' ? 7 : 4.5;

    it('can be read everywhere', () => {
      const pairs: [string, string, string][] = [
        ['text', get('text'), get('canvas').startsWith('var') ? get('background') : get('canvas')],
        ['muted', get('muted'), get('background')],
        ['muted on a field', get('muted'), get('surface')],
        ['the bot', get('botText').startsWith('var') ? get('text') : get('botText'), get('botBubble')],
        ['the person', get('userText'), get('userBubble')],
        ['the header', get('headerText'), get('header')],
        ['the button', get('launcherText', 'headerText'), get('launcher', 'header')],
        ['the accent', get('accentText'), get('accent')],
        ['a link', get('accent'), get('background')],
        ['a link of the bot', get('accent'), get('botBubble')],
        ['a problem', get('danger'), get('background')],
        ['the team', get('positive'), get('background')],
      ];
      const poor = pairs.map(([what, text, behind]) => [what, Math.round(worst(text, behind, under) * 100) / 100] as const).filter(([what, ratio]) => ratio < (what === 'the button' ? 3 : least));
      expect(poor).toEqual([]);
    });
  });
});

describe('the variables of a page', () => {
  it('are taken over when they have the name of one of ours', () => {
    expect(ofPage('linear-gradient(var(--accent), var( --brand ), var(--user-bubble, red))')).toBe('linear-gradient(var(--wz-page-accent), var( --brand ), var(--wz-page-user-bubble, red))');
    expect(ofPage('var(--accent) var(--border)', (name) => name === 'border')).toBe('var(--accent) var(--wz-page-border)');
    expect(pageRule({ accent: ofPage('var(--accent)'), border: ofPage('1px var(--border)'), userBubble: ofPage('var(--accent)') })).toBe(':host{--wz-page-accent:var(--accent);--wz-page-border:var(--border)}');
    expect(pageRule({ accent: 'var(--brand)' })).toBe('');
  });
});

describe('a main color of your own', () => {
  it.each(['#4F46E5', '#FFD60A', '#FF0000', '#00C2A8', '#FFFFFF', '#000000', '#7F7F7F'])('%s stays readable in every theme', (accent) => {
    for (const name of PRESET_NAMES)
      for (const mode of ['light', 'dark'] as const) {
        const base = PRESETS[name][mode];
        const theme = { ...base, ...fromAccent(accent, rgbOf(accent), name, base) };
        const under = rgbOf(base.background as string) as Rgb;
        expect(worst(theme.userText as string, theme.userBubble as string, under), `${name} ${mode} message`).toBeGreaterThanOrEqual(4.4);
        expect(worst(theme.headerText as string, theme.header as string, under), `${name} ${mode} header`).toBeGreaterThanOrEqual(4.4);
        expect(worst(theme.link as string, base.background as string, under), `${name} ${mode} link`).toBeGreaterThanOrEqual(4.5);
      }
  });

  it('gets black or white text, whichever reads better', () => {
    expect(hexOf(inkOn([255, 214, 10]))).toBe('#111111');
    expect(hexOf(inkOn([29, 78, 216]))).toBe('#FFFFFF');
    expect(contrast(readable([255, 214, 10], [255, 255, 255]), [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the variables', () => {
  it('always give way to the CSS of the page', () => {
    const all = new Map(variables({ accent: '#111111', radiusBubble: '4px' }));
    expect(all.get('--accent')).toBe('var(--wz-accent, #111111)');
    expect(all.get('--radius-bubble')).toBe('var(--wz-radius-bubble, 4px)');
    expect(all.get('--user-bubble')).toBe('var(--wz-user-bubble, var(--accent))');
    expect(all.size).toBe(Object.keys(DEFAULTS).length);
  });

  it('never lead back to themselves', () => {
    const uses = new Map(variables({}).map(([name, value]) => [name, [...value.matchAll(/var\((--(?!wz-)[a-z-]+)\)/g)].map((found) => found[1] as string)]));
    const walk = (name: string, seen: string[]): void => {
      expect(seen, `${[...seen, name].join(' → ')}`).not.toContain(name);
      for (const next of uses.get(name) ?? []) walk(next, [...seen, name]);
    };
    for (const name of uses.keys()) walk(name, []);
  });
});
