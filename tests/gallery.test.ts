// @vitest-environment jsdom
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import type { Look } from '../examples/gallery/look';
import { START, codeOf, fromQuery, settingsOf, toQuery } from '../examples/gallery/look';
import { THEME_TOKENS } from '../src/chat';
import { readAttributes } from '../src/features/bots/widget/settings';

const FACTS = { apiUrl: 'https://wizmoni.example.com', bot: 'YOUR_BOT_ID', publishableKey: 'wzpk_YOUR_KEY' };
const looks: [string, Look][] = [
  ['nothing changed', START],
  ['a corner of its own', { ...START, preset: 'candy', accent: '#DB2777', corner: 'top-left', launcher: 'pill', draggable: true, snap: 'corner' }],
  ['a place and a logo of its own', { ...START, position: '100% 55%', launcher: 'avatar', avatarShape: 'free', launcherMotion: 'pulse', draggable: true, dragPart: 'button', snap: 'side', resizable: true }],
  ['every slider and a font with quotes', { ...START, layout: 'sidebar', mode: 'dark', locale: 'ar', font: 'rounded', sizes: { radius: 0, fontSize: 17.5, gap: 20, width: 480, height: 700, launcherSize: 72, speed: 1.4 } }],
  ['inside a page', { ...START, preset: 'terminal', layout: 'inline', draggable: true, launcher: 'icon', corner: 'top-right' }],
];

const element = (html: string, tag: string) => new DOMParser().parseFromString(html, 'text/html').querySelector(tag) as HTMLElement;

describe('the gallery', () => {
  it.each(looks)('keeps a look in its address: %s', (_, look) => {
    expect(fromQuery(`?${toQuery(look)}`)).toEqual(look);
  });

  it('ignores what an address cannot mean', () => {
    expect(fromQuery('?preset=nothing&layout=&accent=red&font=x&radius=round&position=left&launcherMotion=fly&toString=1&lang=tr')).toEqual(START);
    expect(fromQuery('?radius=900&speed=-4').sizes).toEqual({ radius: 36, speed: 0 });
  });

  it.each(looks)('writes the same look in every way: %s', (_, look) => {
    const expected = { ...FACTS, ...settingsOf(look) };
    expect(readAttributes(element(codeOf('script', look), 'script'), { onlyData: true })).toEqual(expected);
    expect(readAttributes(element(codeOf('tag', look), 'wizmoni-chat'))).toEqual(expected);

    let given: unknown;
    runInNewContext(codeOf('npm', look).replace(/^import .*$/m, ''), { createChat: (options: unknown) => (given = options) });
    expect(given).toEqual(expected);

    const { outputText } = ts.transpileModule(codeOf('react', look), { compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
    const exports: { SupportChat?: () => unknown } = {};
    runInNewContext(outputText, { exports, require: () => ({}), React: { createElement: (_type: unknown, props: unknown) => props } });
    expect(exports.SupportChat?.()).toEqual(expected);
  });

  it.each(looks)('sets only variables the chat knows: %s', (_, look) => {
    const known = THEME_TOKENS.map((token) => `--wz-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`);
    const named = codeOf('css', look).match(/--wz-[\w-]+/g) ?? [];
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((name) => !known.includes(name))).toEqual([]);
  });
});
