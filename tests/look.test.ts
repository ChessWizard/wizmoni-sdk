// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatConfig } from '../src/chat';
import { fullLook } from '../src/features/bots/widget/look';
import { besideOf, placeOf, snapped, spotOf } from '../src/features/bots/widget/room';
import { OBSERVED, readAttributes, together } from '../src/features/bots/widget/settings';
import { watchedDemo } from './helpers/demo';
import { freshPage, inside, wait } from './helpers/page';

beforeEach(() => {
  freshPage();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  for (const chat of document.querySelectorAll('wizmoni-chat')) (chat).destroy?.();
});

const tag = (html: string) => {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
};

describe('attributes', () => {
  it('say the same as the options', () => {
    const element = tag(`<x-chat api-url="https://chat.example.com" bot="b1" publishable-key="wzpk_1" layout="bar" data-preset="candy" draggable="true" data-draggable title="A hint" data-title="Ask Acme"
      starters="Prices | Returns |" teaser-after-ms="100" sound="off" selection teaser="false" lang="tr" texts='{"open":"Hey"}' theme-radius="4px" data-theme-font-size="17px"></x-chat>`);
    expect(readAttributes(element)).toEqual({ apiUrl: 'https://chat.example.com', bot: 'b1', publishableKey: 'wzpk_1', layout: 'bar', preset: 'candy', draggable: true, title: 'Ask Acme', starters: ['Prices', 'Returns'], teaserAfterMs: 100, sound: false, selection: true, teaser: false, locale: 'tr', texts: { open: 'Hey' }, theme: { radius: '4px', fontSize: '17px' } });
  });

  it('on a script only count with data- in front', () => {
    const element = tag('<script async data-api-url="https://chat.example.com" data-bot="b1" bot="b2" lang="tr" data-locale="de" nonce="n1" title="x"></script>');
    expect(readAttributes(element, { onlyData: true })).toEqual({ apiUrl: 'https://chat.example.com', bot: 'b1', locale: 'de' });
  });

  it('what cannot be read is left out, with a warning where it helps', () => {
    const element = tag('<x-chat texts="{open:1}" teaser-after-ms="soon" title="x" preset="" theme-radius="" unknown="1"></x-chat>');
    expect(readAttributes(element)).toEqual({});
    expect(console.warn).toHaveBeenCalledWith('[wizmoni] texts is not valid JSON.');
  });

  it('go over the options, parts of a theme one by one', () => {
    expect(together({ preset: 'paper', theme: { radius: '1px', gap: '2px' }, texts: { open: 'A', close: 'B' } }, { preset: 'candy', theme: { gap: '3px' }, texts: { close: 'C' } })).toEqual({ preset: 'candy', theme: { radius: '1px', gap: '3px' }, texts: { open: 'A', close: 'C' } });
  });

  it('are watched by the element, except the two that mean something else in HTML', () => {
    for (const name of ['layout', 'data-layout', 'api-url', 'theme-accent-text', 'data-title', 'data-draggable', 'lang']) expect(OBSERVED).toContain(name);
    expect(OBSERVED).not.toContain('title');
    expect(OBSERVED).not.toContain('draggable');
    expect(new Set(OBSERVED).size).toBe(OBSERVED.length);
  });

  it('can be changed at any time', async () => {
    const demo = watchedDemo();
    const { defineChat } = await import('../src/chat');
    defineChat();
    const element = document.createElement('wizmoni-chat');
    element.options = { fetch: demo.fetch };
    for (const [name, value] of Object.entries({ 'api-url': demo.server.setup.apiUrl, bot: 'demo', 'publishable-key': 'wzpk_demo', preset: 'paper' })) element.setAttribute(name, value);
    document.body.append(element);
    const { frame, texts } = inside(element);
    await wait(() => expect(frame.dataset.preset).toBe('paper'));
    const { client } = element;
    element.setAttribute('preset', 'brutal');
    element.setAttribute('data-title', 'Hello');
    element.setAttribute('theme-accent', '#123456');
    await wait(() => expect(frame.dataset.preset).toBe('brutal'));
    expect(texts('.names h2')).toEqual(['Hello']);
    expect(frame.style.getPropertyValue('--accent')).toBe('var(--wz-accent, #123456)');
    element.removeAttribute('preset');
    await wait(() => expect(frame.dataset.preset).toBe('aurora'));
    expect(element.client).toBe(client);
  });
});

describe('what the chat looks like', () => {
  const config: ChatConfig = {
    bot: { id: 'b1', name: 'Wizard', description: '' },
    signIn: 'optional',
    language: 'en',
    greeting: 'Hi',
    starters: ['One'],
    features: { files: true, rating: true, history: true, person: true },
    limits: { message: 20_000, files: 10, imageBytes: 7_500_000, fileBytes: 20_000_000, totalBytes: 90_000_000 },
    privacyUrl: 'https://example.com/privacy',
    appearance: { preset: 'paper', mode: 'auto', accent: null, layout: 'popup', corner: 'bottom-left', draggable: true, title: '', subtitle: 'Here to help', avatarUrl: '', teaser: 'Hello' },
  } as unknown as ChatConfig;
  const look = (options: Parameters<typeof fullLook>[1] = {}, dark = false) => fullLook(config, options, dark, document.body);

  it('comes from the console until the page says otherwise', () => {
    expect(look()).toMatchObject({ preset: 'paper', layout: 'popup', corner: 'bottom-left', draggable: true, title: 'Wizard', subtitle: 'Here to help', starters: ['One'], teaser: 'Hello', privacyUrl: 'https://example.com/privacy', hasOwnAccent: false });
    expect(look({ preset: 'candy', layout: 'bubble', corner: 'top-left', draggable: false, title: 'Ask', subtitle: '', starters: [], teaser: false, privacyUrl: '' })).toMatchObject({ preset: 'candy', layout: 'bubble', corner: 'top-left', draggable: false, title: 'Ask', subtitle: '', starters: [], teaser: '', privacyUrl: '' });
  });

  it('is there before the console has answered', () => {
    expect(fullLook(null, {}, false, document.body)).toMatchObject({ preset: 'aurora', layout: 'bubble', corner: 'bottom-right', launcher: 'face', title: '', shortcut: false });
  });

  it('a name that does not exist is ignored, with a list of those that do', () => {
    expect(look({ preset: 'neon' as never, corner: 'middle' as never })).toMatchObject({ preset: 'paper', corner: 'bottom-left' });
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/^\[wizmoni\] There is no preset called "neon"\. There is aurora, classic, /));
  });

  it('the layout has a size of its own, which a theme can change', () => {
    expect(look({ layout: 'popup' }).theme).toMatchObject({ width: '560px', widthLarge: '920px' });
    expect(look({ layout: 'bar' }).theme).toMatchObject({ width: '640px', height: '620px' });
    expect(look({ layout: 'bubble' }).theme.width).toBeUndefined();
    expect(look({ layout: 'popup', theme: { width: '700px' } }).theme.width).toBe('700px');
    expect(look({ layout: 'bar' }).shortcut).toBe(true);
    expect(look({ layout: 'bar', shortcut: false }).shortcut).toBe(false);
  });

  it('an accent of your own goes through the whole theme, and what stands on it stays readable', () => {
    const dark = look({ preset: 'aurora', accent: '#0f172a' });
    const light = look({ preset: 'aurora', accent: '#fde047' });
    expect(dark).toMatchObject({ hasOwnAccent: true, theme: { accent: '#0f172a', accentText: '#FFFFFF' } });
    expect(light.theme.accent).toBe('#fde047');
    expect(light.theme.accentText).not.toBe('#FFFFFF');
    expect(look({ theme: { accent: '#0f172a' } })).toMatchObject({ hasOwnAccent: true, theme: { accent: '#0f172a' } });
  });

  it('reads a color of the page as it is in the light or the dark the chat shows', () => {
    const painted = vi.spyOn(window, 'getComputedStyle').mockImplementation((probe) => ({ color: (probe as HTMLElement).style.colorScheme === 'dark' ? 'rgb(94, 234, 212)' : 'rgb(15, 118, 110)' }) as CSSStyleDeclaration);
    expect(look({ accent: 'var(--brand)' }).theme).toMatchObject({ accent: 'var(--brand)', accentText: '#FFFFFF' });
    expect(look({ accent: 'var(--brand)' }, true).theme).toMatchObject({ accent: 'var(--brand)', accentText: '#111111' });
    painted.mockRestore();
  });

  it('means the variable of the page when a token is set to one of its own name', () => {
    const { theme } = look({ accent: 'var(--accent)', theme: { background: 'var(--background)', header: 'var(--accent)' } });
    expect(theme).toMatchObject({ accent: 'var(--wz-page-accent)', background: 'var(--wz-page-background)', header: 'var(--accent)' });
    expect(look({ theme: { accent: 'var(--accent)' } }).theme.accent).toBe('var(--wz-page-accent)');
  });

  it('a pill is round at its ends, whatever the theme makes of the round button', () => {
    expect(look({ preset: 'aurora', launcher: 'pill' }).theme.radiusLauncher).toBe('99px');
    expect(look({ launcher: 'pill', theme: { radiusLauncher: '6px' } }).theme.radiusLauncher).toBe('6px');
  });
});

describe('places on the page', () => {
  const view = { width: 1024, height: 768 };
  const dock = (left: number, top: number) => ({ left, top, width: 60, height: 60 });

  it('are kept as shares, so that they fit another window', () => {
    const corner = spotOf(dock(view.width - 72, view.height - 72));
    expect(corner).toEqual({ x: 1, y: 1 });
    expect(placeOf(corner, { width: 60, height: 60 })).toEqual({ left: 952, top: 696 });
    expect(spotOf(dock(-50, 4_000))).toEqual({ x: 0, y: 1 });
    expect(placeOf({ x: 0.5, y: 0.5 }, { width: 2_000, height: 60 }).left).toBe(12);
  });

  it('move to the side or the corner that is nearest', () => {
    const size = { width: 60, height: 60 };
    expect(snapped({ x: 0.8, y: 0.4 }, 'none', size)).toEqual({ x: 0.8, y: 0.4 });
    expect(snapped({ x: 0.8, y: 0.4 }, 'edge', size)).toEqual({ x: 1, y: 0.4 });
    expect(snapped({ x: 0.4, y: 0.9 }, 'edge', size)).toEqual({ x: 0.4, y: 1 });
    expect(snapped({ x: 0.8, y: 0.4 }, 'corner', size)).toEqual({ x: 1, y: 0 });
  });

  it('the window opens where it has room: above, below or beside', () => {
    const size = { width: 400, height: 600 };
    const above = besideOf(dock(940, 684), size);
    expect(above).toMatchObject({ left: 600, top: 70 });
    const below = besideOf(dock(24, 24), size);
    expect(below).toMatchObject({ left: 24, top: 98 });
    const beside = besideOf(dock(940, 350), size);
    expect(beside.left).toBe(526);
    expect(beside.top).toBeGreaterThanOrEqual(12);
    expect(beside.top + 600).toBeLessThanOrEqual(view.height - 12);
    const narrow = besideOf(dock(400, 350), { width: 700, height: 600 });
    expect(narrow.most).toBeLessThan(600);
  });
});
