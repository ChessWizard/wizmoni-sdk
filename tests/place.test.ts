// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatElementEvents } from '../src/chat';
import { readAttributes } from '../src/features/bots/widget/settings';
import { besideOf, inMiddle, overBar, readPlace, snapped, writePlace } from '../src/features/bots/widget/room';
import { fitsPage } from '../src/features/bots/widget/where';
import { freshPage, shownChat, wait } from './helpers/page';

const SPOT = 'wizmoni:demo:spot';
let kept: { local: Storage; session: Storage };

beforeEach(() => {
  kept = freshPage();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  for (const chat of document.querySelectorAll('wizmoni-chat')) chat.destroy();
  vi.unstubAllGlobals();
});

const point = (type: string, x: number, y: number) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, composed: true, cancelable: true });
const boxed = (element: HTMLElement, left: number, top: number, width: number, height: number) => {
  element.getBoundingClientRect = () => ({ left, top, width, height }) as DOMRect;
};

function pull(from: HTMLElement, x: number, y: number): void {
  from.dispatchEvent(point('pointerdown', 500, 400));
  window.dispatchEvent(point('pointermove', 500 + x, 400 + y));
  window.dispatchEvent(point('pointerup', 500 + x, 400 + y));
}

describe('a place on the page', () => {
  it('is read the way people write it', () => {
    expect(readPlace('72% 40%')).toEqual({ x: 0.72, y: 0.4 });
    expect(readPlace(' 7.5 , 100 ')).toEqual({ x: 0.075, y: 1 });
    expect(readPlace('140% 0%')).toEqual({ x: 1, y: 0 });
    for (const text of ['', 'left', '40%', '10% 20% 30%', '-4% 10%']) expect(readPlace(text), text).toBeNull();
    expect(writePlace({ x: 0.7249, y: 1 / 3 })).toBe('72.5% 33.3%');
  });

  it('can be the nearest of the two sides', () => {
    const size = { width: 60, height: 60 };
    expect(snapped({ x: 0.7, y: 0.95 }, 'side', size)).toEqual({ x: 1, y: 0.95 });
    expect(snapped({ x: 0.2, y: 0.02 }, 'side', size)).toEqual({ x: 0, y: 0.02 });
  });

  it('says which way a window grows from it', () => {
    const size = { width: 400, height: 600 };
    const dock = (left: number, top: number) => ({ left, top, width: 60, height: 60 });
    expect(besideOf(dock(940, 684), size).grow).toEqual({ x: -1, y: -1 });
    expect(besideOf(dock(24, 24), size).grow).toEqual({ x: 1, y: 1 });
    expect(besideOf(dock(940, 350), size).grow).toEqual({ x: -1, y: 2 });
    expect(overBar(dock(480, 690), size).grow).toEqual({ x: 2, y: -1 });
    expect(inMiddle(size)).toMatchObject({ left: 312, top: 84, grow: { x: 2, y: 2 } });
  });

  it('can be the start of the closed chat, and the corner is only for when there is none', async () => {
    const { chat, get, frame } = await shownChat({ position: '10% 25%' });
    const dock = get('.dock');
    expect(dock.hasAttribute('data-placed')).toBe(true);
    expect(dock.style.getPropertyValue('--dock-x')).toBe(`${12 + 0.1 * (1024 - 24)}px`);
    expect(dock.style.getPropertyValue('--dock-y')).toBe(`${12 + 0.25 * (768 - 24)}px`);
    expect([frame.dataset.corner, dock.dataset.side, dock.hasAttribute('data-low')]).toEqual(['top-left', 'left', false]);
    chat.configure({ position: undefined });
    await wait(() => expect(dock.hasAttribute('data-placed')).toBe(false));
    expect(frame.dataset.corner).toBe('bottom-right');
  });

  it('is reached from the corner the button stands in, not from the edge of the page', async () => {
    const { chat, get } = await shownChat({ draggable: true });
    const dock = get('.dock');
    boxed(get('.opener'), 940, 684, 60, 60);
    const stops: string[] = [];
    dock.getBoundingClientRect = () => {
      stops.push([dock.style.getPropertyValue('--dock-x'), dock.style.getPropertyValue('--dock-y'), dock.style.transition].join(' '));
      return new DOMRect();
    };
    chat.moveTo('0% 50%');
    expect(stops).toEqual(['940px 684px none']);
    expect([dock.style.getPropertyValue('--dock-x'), dock.style.transition]).toEqual(['12px', '']);
    chat.moveTo('0% 10%');
    expect(stops).toHaveLength(1);
  });

  it('comes from the console too, unless the page names a corner', async () => {
    const options = { appearance: { position: '50% 50%', draggable: true, snap: 'corner', launcherMotion: 'float' } } as const;
    const { get, frame, chat } = await shownChat({}, options);
    expect(get('.dock').hasAttribute('data-placed')).toBe(true);
    expect(frame.dataset).toMatchObject({ motion: 'float', draggable: 'both' });
    chat.configure({ corner: 'top-left' });
    await wait(() => expect(get('.dock').hasAttribute('data-placed')).toBe(false));
    expect(frame.dataset.corner).toBe('top-left');
  });

  it('says so when it cannot be read', async () => {
    const { get } = await shownChat({ position: 'somewhere' });
    expect(get('.dock').hasAttribute('data-placed')).toBe(false);
    expect(console.warn).toHaveBeenCalledWith('[wizmoni] "somewhere" is no position. Write it like "85% 40%": from the left and from the top.');
  });
});

describe('what visitors move', () => {
  it('tells the page where it went, and is there again on the next page', async () => {
    const { chat, get } = await shownChat({ draggable: true, snap: 'side' });
    const moves: ChatElementEvents['move'][] = [];
    chat.on('move', (move) => moves.push(move));
    boxed(get('.opener'), 940, 684, 60, 60);
    pull(get('.opener'), -700, -300);
    expect(moves).toEqual([{ part: 'button', position: '0% 54.4%' }]);
    chat.destroy();
    const again = await shownChat({ draggable: true });
    expect(again.get('.dock').dataset.side).toBe('left');
    expect(again.get('.dock').hasAttribute('data-placed')).toBe(true);
  });

  it.each([
    ['tab', () => kept.session, true],
    ['never', () => kept.local, false],
  ] as const)('counts as long as you say: %s', async (rememberPlace, store, stays) => {
    const { chat, get } = await shownChat({ draggable: true, rememberPlace });
    boxed(get('.opener'), 940, 684, 60, 60);
    pull(get('.opener'), -700, -300);
    expect(get('.dock').hasAttribute('data-placed')).toBe(true);
    expect(Boolean(store().getItem(SPOT))).toBe(stays);
    expect(kept.local.getItem(SPOT)).toBeNull();
    chat.destroy();
    const again = await shownChat({ draggable: true, rememberPlace });
    expect(again.get('.dock').hasAttribute('data-placed')).toBe(stays);
  });

  it('can be only the button, or only the window', async () => {
    const { chat, get, frame } = await shownChat({ draggable: true, dragPart: 'window', open: true });
    boxed(get('.opener'), 940, 684, 60, 60);
    boxed(get('.panel'), 600, 70, 400, 600);
    pull(get('.opener'), -300, 0);
    expect(get('.dock').hasAttribute('data-placed')).toBe(false);
    pull(get('.header'), -300, 20);
    const { window: spot } = JSON.parse(kept.local.getItem(SPOT) as string) as { window: { x: number } };
    expect(spot.x).toBeCloseTo((300 - 12) / (1024 - 24 - 400), 5);
    chat.configure({ dragPart: 'button' });
    await wait(() => expect(frame.dataset.draggable).toBe('button'));
    kept.local.clear();
    pull(get('.header'), -100, 0);
    expect(kept.local.getItem(SPOT)).toBeNull();
    pull(get('.opener'), -300, 0);
    expect(get('.dock').hasAttribute('data-placed')).toBe(true);
  });

  it('is not lost to the browser, which would carry away the picture on the button', async () => {
    const { get } = await shownChat({ draggable: true, avatarUrl: '/logo.gif' });
    const picture = get('.launcher img');
    expect(picture.getAttribute('draggable')).toBe('false');
    const carried = new Event('dragstart', { bubbles: true, cancelable: true, composed: true });
    picture.dispatchEvent(carried);
    expect(carried.defaultPrevented).toBe(true);
  });

  it('can be put back from the menu', async () => {
    const { chat, get, button, texts } = await shownChat({ draggable: true, resizable: true, open: true });
    get('[part="menu-button"]').click();
    expect(texts('.menu [role="menuitem"]')).not.toContain('Back to its place');
    get('[part="menu-button"]').click();
    const moves: ChatElementEvents['move'][] = [];
    chat.on('move', (move) => moves.push(move));
    boxed(get('.opener'), 940, 684, 60, 60);
    pull(get('.opener'), -700, -300);
    get('[part="menu-button"]').click();
    button('Back to its place').click();
    expect(get('.dock').hasAttribute('data-placed')).toBe(false);
    expect(kept.local.getItem(SPOT)).toBeNull();
    expect(moves.at(-1)).toEqual({ part: 'button', position: null });
  });

  it('can be the size of the window, also with the arrow keys', async () => {
    const { chat, get, frame, press } = await shownChat({ resizable: true, open: true });
    const grip = get('.grip');
    expect(grip.hidden).toBe(false);
    expect(grip.dataset.at).toBe('top-left');
    expect(grip.getAttribute('aria-label')).toBe('Pull to change the size, or use the arrow keys');
    boxed(get('.panel'), 600, 200, 400, 500);
    pull(grip, -80, -10_000);
    const width = () => frame.style.getPropertyValue('--own-wide');
    expect(width()).toBe('480px');
    expect(Number.parseFloat(frame.style.getPropertyValue('--own-tall'))).toBeLessThanOrEqual(768 - 24);
    press('ArrowLeft', {}, grip);
    expect(width()).toBe('424px');
    grip.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(frame.hasAttribute('data-sized')).toBe(false);
    chat.configure({ resizable: false });
    await wait(() => expect(grip.hidden).toBe(true));
  });
});

describe('moveTo()', () => {
  it('moves it for the page, also when visitors may not', async () => {
    const { chat, get } = await shownChat();
    const moves: ChatElementEvents['move'][] = [];
    chat.on('move', (move) => moves.push(move));
    chat.moveTo('20% 30%');
    expect(get('.dock').dataset.side).toBe('left');
    chat.moveTo('40% 40%', 'window');
    chat.moveTo(null);
    expect(get('.dock').hasAttribute('data-placed')).toBe(false);
    expect(moves).toEqual([{ part: 'button', position: '20% 30%' }, { part: 'window', position: '40% 40%' }, { part: 'button', position: null }]);
    chat.moveTo('there');
    expect(moves).toHaveLength(3);
    expect(console.warn).toHaveBeenCalledWith('[wizmoni] "there" is no position. Write it like "85% 40%": from the left and from the top.');
  });
});

describe('pictures', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  it('take the place of the face everywhere, and the button may have another one', async () => {
    const { chat, root, get } = await shownChat({ avatarUrl: 'https://acme.example/logo.gif' });
    const shown = () => [...root.querySelectorAll('.face .still')].map((picture) => picture.getAttribute('src'));
    expect(new Set(shown())).toEqual(new Set(['https://acme.example/logo.gif']));
    expect(get('.mark .face').hasAttribute('data-picture')).toBe(true);
    chat.configure({ launcherUrl: PNG });
    await wait(() => expect(get('.mark .still').getAttribute('src')).toBe(PNG));
    expect(get('.header-face .still').getAttribute('src')).toBe('https://acme.example/logo.gif');
  });

  it('can be a short film, silent and over and over', async () => {
    const { get } = await shownChat({ avatarUrl: 'https://acme.example/wave.webm?v=2' });
    const film = get<HTMLVideoElement>('.mark .still');
    expect(film.tagName).toBe('VIDEO');
    expect([film.muted, film.loop, film.autoplay, film.hasAttribute('playsinline')]).toEqual([true, true, true, true]);
  });

  it('give way to the face when they are not there', async () => {
    const { get } = await shownChat({ avatarUrl: 'https://acme.example/gone.png', avatarBusyUrl: 'https://acme.example/busy.gif', avatarShape: 'free' });
    const face = get('.mark .face');
    expect(get('.launcher').hasAttribute('data-free')).toBe(true);
    get('.mark .still').dispatchEvent(new Event('error'));
    expect(face.hasAttribute('data-picture')).toBe(false);
    expect(face.hasAttribute('data-busy')).toBe(true);
    await wait(() => expect(get('.launcher').hasAttribute('data-free')).toBe(false));
  });

  it('stand still for people who asked their device for less motion', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined }));
    const drawn = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: drawn } as unknown as null);
    const { get } = await shownChat({ avatarUrl: 'https://acme.example/logo.gif' });
    get('.mark .still').dispatchEvent(new Event('load'));
    expect(get('.mark .still').tagName).toBe('CANVAS');
    expect(drawn).toHaveBeenCalledOnce();
    const film = await shownChat({ avatarUrl: 'https://acme.example/wave.mp4' });
    expect(film.get<HTMLVideoElement>('.mark .still').autoplay).toBe(false);
  });

  it('stand behind the messages without a way out of the style', async () => {
    const { chat, frame } = await shownChat({ backgroundUrl: 'https://acme.example/a.png?x=")}body{display:none}\\' });
    expect(frame.hasAttribute('data-pictured')).toBe(true);
    expect(frame.style.getPropertyValue('--picture')).toBe('url("https://acme.example/a.png?x=%22)}body{display:none}\\\\")');
    chat.configure({ backgroundUrl: '' });
    await wait(() => expect(frame.hasAttribute('data-pictured')).toBe(false));
    expect(frame.style.getPropertyValue('--picture')).toBe('');
  });
});

describe('where and when it shows', () => {
  const at = (pathname: string, host = 'acme.example') => ({ host, pathname });

  it('knows its pages', () => {
    expect(fitsPage([], at('/anything'))).toBe(true);
    for (const [pages, path, fits] of [
      [['/help/*'], '/help', true],
      [['/help/*'], '/help/orders/late', true],
      [['/help/*'], '/helpdesk', false],
      [['/help'], '/help/', true],
      [['/help'], '/help/orders', false],
      [['!/checkout'], '/checkout', false],
      [['!/checkout'], '/cart', true],
      [['/shop/*', '!/shop/checkout*'], '/shop/checkout-2', false],
      [['/shop/*', '!/shop/checkout*'], '/shop/shoes', true],
      [['/*/faq'], '/en/faq', true],
      [['acme.example/help'], '/help', true],
      [['https://other.example/help'], '/help', false],
      [['*'], '/', true],
      [['/a.b(c)'], '/a.b(c)', true],
      [['/a.b'], '/axb', false],
    ] as const) expect(fitsPage(pages, at(path)), `${pages.join()} on ${path}`).toBe(fits);
  });

  it('comes and goes with the address, and stays open meanwhile', async () => {
    const { chat, frame } = await shownChat({ pages: ['!/checkout/*'] });
    chat.open();
    history.pushState(null, '', '/checkout/pay');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await wait(() => expect(frame.hidden).toBe(true));
    history.pushState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await wait(() => expect(frame.hidden).toBe(false));
    expect(chat.isOpen).toBe(true);
  });

  it('can be for phones or for all others', async () => {
    const phone = { matches: false, change: undefined as (() => void) | undefined };
    vi.stubGlobal('matchMedia', (query: string) => ({ get matches() { return query.includes('480px') && phone.matches; }, addEventListener: (_: string, handler: () => void) => { if (query.includes('480px')) phone.change = handler; }, removeEventListener: () => undefined }));
    const { frame } = await shownChat({ devices: 'desktop' });
    expect(frame.hidden).toBe(false);
    phone.matches = true;
    phone.change?.();
    await wait(() => expect(frame.hidden).toBe(true));
  });

  it('opens by itself once in a tab, and leaves the keyboard where it is', async () => {
    const own = document.createElement('input');
    document.body.append(own);
    own.focus();
    const { chat, frame } = await shownChat({ openAfterMs: 5 });
    await wait(() => expect(chat.isOpen).toBe(true));
    await wait(() => expect(frame.hasAttribute('data-open')).toBe(true));
    expect(document.activeElement).toBe(own);
    chat.destroy();
    const again = await shownChat({ openAfterMs: 5 });
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(again.chat.isOpen).toBe(false);
  });

  it('does not open by itself for somebody who had it open already', async () => {
    const { chat } = await shownChat({ openAfterMs: 30 });
    chat.open();
    chat.close();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(chat.isOpen).toBe(false);
    chat.destroy();
    const again = await shownChat({ openAfterMs: 5 });
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(again.chat.isOpen).toBe(false);
  });

  it('leaves out what you do not want, and says when it does not know it', async () => {
    const { frame } = await shownChat({ hide: ['size', 'menu', 'nothing' as 'time'] });
    expect(frame.dataset.hide).toBe('size menu');
    expect(console.warn).toHaveBeenCalledWith('[wizmoni] There is no piece to hide called "nothing". There is header, face, size, menu, close, time, copy, badge.');
  });
});

describe('the tag', () => {
  it('takes all of it as attributes', () => {
    const holder = document.createElement('div');
    holder.innerHTML = '<x-chat position="10% 20%" data-draggable drag-part="button" remember-place="tab" resizable avatar-url="/logo.gif" avatar-shape="free" launcher-motion="float" hide="size|menu" open-after-ms="3000" devices="desktop" pages="/help/*|!/help/admin"></x-chat>';
    expect(readAttributes(holder.firstElementChild as Element)).toEqual({ position: '10% 20%', draggable: true, dragPart: 'button', rememberPlace: 'tab', resizable: true, avatarUrl: '/logo.gif', avatarShape: 'free', launcherMotion: 'float', hide: ['size', 'menu'], openAfterMs: 3_000, devices: 'desktop', pages: ['/help/*', '!/help/admin'] });
  });
});
