import type { ChatTheme } from '@wizmoni/sdk/chat';
import { PRESETS, PRESET_NAMES } from '@wizmoni/sdk/chat';
import type { Look, Slider, Way } from './look';
import { CORNERS, DRAG_PARTS, FONTS, LAUNCHERS, LAYOUTS, LOCALES, MODES, MOTIONS, SHAPES, SLIDERS, SNAPS, START, WAYS, codeOf, fromQuery, toQuery } from './look';
import type { Scene } from './stage';
import { galleryLanguage, wordsIn } from './words';

const HOME = 'https://github.com/ChessWizard/wizmoni-sdk';
const ACCENTS = ['#5B4FE9', '#0F766E', '#DB2777', '#EA580C', '#2563EB', '#FACC15', '#111827'];
const VIEWS = { desktop: [1180, 800], phone: [390, 760] } as const;
const SCENES: readonly Scene[] = ['start', 'talk', 'team', 'closed'];

type View = keyof typeof VIEWS;
type Attributes = Record<string, string | boolean | ((event: Event) => void)>;

const language = galleryLanguage();
const words = wordsIn(language);
let look = fromQuery(location.search);
let scene: Scene = 'start';
let view: View = matchMedia('(max-width: 640px)').matches ? 'phone' : 'desktop';
let way: Way = 'script';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value === 'function') element.addEventListener(name, value);
    else if (value !== false) element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children);
  return element;
}

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const isDark = () => (look.mode === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches : look.mode === 'dark');

const drawings: (() => void)[] = [];
const frame = make('iframe', { title: words.scene, src: `stage.html?lang=${language}` });
const stageOf = () => frame.contentWindow?.stage;

function draw(): void {
  drawings.forEach((work) => work());
}

function change(part: Partial<Look>, next: Scene = scene === 'closed' ? 'start' : scene): void {
  look = { ...look, ...part };
  scene = next;
  const query = new URLSearchParams(toQuery(look));
  query.set('lang', language);
  history.replaceState(null, '', `?${query}`);
  draw();
  stageOf()?.show(look, scene);
}

interface Group<T extends string> {
  name: string;
  label: string;
  options: readonly T[];
  now: () => T;
  choose: (value: T) => void;
  show: (value: T) => (Node | string)[];
  kind?: string;
  isOff?: (value: T) => boolean;
}

function group<T extends string>({ name, label, options, now, choose, show, kind = 'segments', isOff }: Group<T>): HTMLElement {
  const inputs = options.map((value) => make('input', { type: 'radio', name, value, change: () => choose(value) }));
  const element = make('fieldset', { class: kind }, make('legend', {}, label), ...options.map((value, index) => make('label', {}, inputs[index] as HTMLInputElement, ...show(value))));
  drawings.push(() => {
    inputs.forEach((input, index) => {
      input.checked = input.value === now();
      input.disabled = isOff?.(options[index] as T) ?? false;
    });
  });
  return element;
}

function select<T extends string>(label: string, options: readonly (readonly [T, string])[], now: () => T, choose: (value: T) => void, hidden?: () => boolean): HTMLElement {
  const list = make('select', { change: () => choose(list.value as T) }, ...options.map(([value, text]) => make('option', { value }, text)));
  const element = make('label', { class: 'row' }, make('span', {}, label), list);
  drawings.push(() => {
    list.value = now();
    element.hidden = hidden?.() ?? false;
  });
  return element;
}

function themeTile(preset: Look['preset']): (Node | string)[] {
  const mini = make('span', { class: 'mini', 'aria-hidden': 'true' }, make('i', { class: 'top' }), make('i', { class: 'bot' }), make('i', { class: 'me' }), make('i', { class: 'face' }));
  drawings.push(() => {
    const { shape, light, dark } = PRESETS[preset];
    const theme: ChatTheme = { ...shape, ...(isDark() ? dark : light) };
    mini.removeAttribute('style');
    for (const [token, value] of Object.entries(theme)) mini.style.setProperty(`--${kebab(token)}`, value as string);
  });
  return [mini, make('b', {}, preset)];
}

function colors(): HTMLElement {
  const own = make('input', { type: 'color', 'aria-label': words.otherColor, input: () => change({ accent: own.value.toUpperCase() }) });
  const row = make('div', { class: 'swatches' }, make('button', { type: 'button', class: 'none', title: words.own, 'aria-label': words.own, click: () => change({ accent: '' }) }), ...ACCENTS.map((accent) => make('button', { type: 'button', style: `--swatch: ${accent}`, 'data-accent': accent, title: accent, 'aria-label': accent, click: () => change({ accent }) })), own);
  drawings.push(() => {
    own.value = look.accent || '#7C3AED';
    for (const button of row.querySelectorAll('button')) button.setAttribute('aria-pressed', String((button.dataset.accent ?? '') === look.accent));
  });
  return row;
}

function slider(name: Slider): HTMLElement {
  const [low, high, step, unit] = SLIDERS[name];
  const value = make('output');
  const input = make('input', { type: 'range', min: String(low), max: String(high), step: String(step), input: () => change({ sizes: { ...look.sizes, [name]: Number(input.value) } }) });
  const start = { radius: 20, fontSize: 15, gap: 16, width: 404, height: 680, launcherSize: 60, speed: 1 }[name];
  drawings.push(() => {
    const own = PRESETS[look.preset].shape[name];
    const now = look.sizes[name];
    input.value = String(now ?? (own ? Number.parseFloat(own) : start));
    value.textContent = now === undefined ? '' : `${now}${unit}`;
  });
  return make('label', { class: 'row' }, make('span', {}, words.sliders[name]), input, value);
}

function toggle(label: string, now: () => boolean, choose: (value: boolean) => void): HTMLElement {
  const input = make('input', { type: 'checkbox', role: 'switch', change: () => choose(input.checked) });
  drawings.push(() => (input.checked = now()));
  return make('label', { class: 'row' }, make('span', {}, label), input);
}

const OWN_PLACE = '100% 55%';

/** How far the closed chat stands from the left or from the top. */
function placeSlider(side: 0 | 1): HTMLElement {
  const input = make('input', { type: 'range', min: '0', max: '100', step: '1', input: () => {
    const place = (look.position || OWN_PLACE).split(' ');
    place[side] = `${input.value}%`;
    change({ position: place.join(' ') }, 'closed');
  } });
  const value = make('output');
  const element = make('label', { class: 'row' }, make('span', {}, side ? words.fromTop : words.fromLeft), input, value);
  drawings.push(() => {
    const now = (look.position || OWN_PLACE).split(' ')[side] as string;
    input.value = String(Number.parseInt(now, 10));
    value.textContent = now;
    element.hidden = !look.position;
  });
  return element;
}

function corners(): HTMLElement {
  const element = group({ name: 'corner', label: words.corner, options: CORNERS, now: () => look.corner, choose: (corner) => change({ corner }, 'closed'), show: (value) => [make('span', { class: `spot ${value}`, title: words.corners[value] }, make('i')), make('span', { class: 'unseen' }, words.corners[value])], kind: 'corners' });
  drawings.push(() => (element.hidden = Boolean(look.position)));
  return element;
}

const isPart = () => look.layout === 'inline' || look.layout === 'page';
const section = (title: string, ...children: Node[]) => make('section', {}, make('h2', {}, title), ...children);

function closedSection(): HTMLElement {
  const element = section(
    words.closed,
    group({ name: 'launcher', label: words.closed, options: ['', ...LAUNCHERS], now: () => look.launcher, choose: (launcher) => change({ launcher }, 'closed'), show: (value) => [make('span', {}, value ? words.launchers[value] : words.own)], kind: 'chips' }),
    select(words.shape, SHAPES.map((value) => [value, words.shapes[value]] as const), () => look.avatarShape, (avatarShape) => change({ avatarShape }, 'closed'), () => look.launcher !== 'avatar'),
    select(words.motion, MOTIONS.map((value) => [value, words.motions[value]] as const), () => look.launcherMotion, (launcherMotion) => change({ launcherMotion }, 'closed')),
    corners(),
    toggle(words.ownPlace, () => Boolean(look.position), (isOn) => change({ position: isOn ? OWN_PLACE : '' }, 'closed')),
    placeSlider(0),
    placeSlider(1),
    toggle(words.draggable, () => look.draggable, (draggable) => change({ draggable }, 'closed')),
    select(words.dragPart, DRAG_PARTS.map((value) => [value, words.dragParts[value]] as const), () => look.dragPart, (dragPart) => change({ dragPart }, dragPart === 'window' ? 'start' : 'closed'), () => !look.draggable),
    select(words.snap, SNAPS.map((value) => [value, words.snaps[value]] as const), () => look.snap, (snap) => change({ snap }, 'closed'), () => !look.draggable || look.dragPart === 'window'),
    toggle(words.resizable, () => look.resizable, (resizable) => change({ resizable }, 'start')),
  );
  drawings.push(() => (element.hidden = isPart()));
  return element;
}

function painted(code: string): string {
  const safe = code.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return safe.replace(/('[^'\n]*'|"[^"\n]*")|(&lt;\/?[\w-]+|\/?>)|\b(import|from|export|function|return)\b|(--[\w-]+|#[0-9a-f]{6}\b)/gi, (whole, text?: string, tag?: string, word?: string, token?: string) => (text ? `<q>${text}</q>` : tag ? `<u>${tag}</u>` : word ? `<em>${word}</em>` : token ? `<s>${token}</s>` : whole));
}

function copyButton(label: string, text: () => string): HTMLButtonElement {
  const button: HTMLButtonElement = make('button', { type: 'button', class: 'copy', click: () => {
    void navigator.clipboard.writeText(text()).then(() => {
      button.textContent = words.copied;
      setTimeout(() => (button.textContent = label), 1_600);
    });
  } }, label);
  return button;
}

function codeSection(): HTMLElement {
  const code = make('code');
  const note = make('p', { class: 'note' }, words.cssNote);
  drawings.push(() => {
    code.innerHTML = painted(codeOf(way, look));
    note.hidden = way !== 'css';
  });
  const tabs = group({ name: 'way', label: words.code, options: WAYS, now: () => way, choose: (next) => {
    way = next;
    draw();
  }, show: (value) => [make('span', {}, words.ways[value])] });
  return make('section', { class: 'code' }, make('div', { class: 'bar' }, tabs, copyButton(words.copy, () => codeOf(way, look))), make('pre', { tabindex: '0' }, code), note);
}

function stageSection(): HTMLElement {
  const screen = make('div', { class: 'screen' }, frame);
  const area = make('div', { class: 'area' }, screen);
  const fit = () => {
    const [width, height] = VIEWS[view];
    const scale = Math.min(1, area.clientWidth / width, area.clientHeight / height);
    screen.dataset.view = view;
    screen.style.width = `${width * scale}px`;
    screen.style.height = `${height * scale}px`;
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.scale = String(scale);
  };
  new ResizeObserver(fit).observe(area);
  drawings.push(fit);
  return make('section', { class: 'stage' }, make('div', { class: 'bar' },
    group({ name: 'scene', label: words.scene, options: SCENES, now: () => scene, choose: (next) => change({}, next), show: (value) => [make('span', {}, words.scenes[value])], isOff: (value) => value === 'closed' && isPart() }),
    group({ name: 'view', label: words.view, options: Object.keys(VIEWS) as View[], now: () => view, choose: (next) => {
      view = next;
      draw();
    }, show: (value) => [make('span', {}, words.views[value])] })), area);
}

document.documentElement.lang = language;
document.title = words.title;
const other = language === 'tr' ? 'en' : 'tr';
document.querySelector('#gallery')?.append(
  make('aside', {},
    make('header', {}, make('a', { class: 'brand', href: HOME }, make('i'), 'wizmoni'), make('nav', {}, make('a', { href: `wall.html?lang=${language}` }, words.all), make('a', { href: `${HOME}/blob/main/docs/${language}/README.md` }, words.docs), make('a', { href: `?lang=${other}`, lang: other }, other === 'tr' ? 'Türkçe' : 'English'))),
    make('h1', {}, words.heading),
    make('p', { class: 'lead' }, words.lead),
    section(words.theme, group({ name: 'preset', label: words.theme, options: PRESET_NAMES, now: () => look.preset, choose: (preset) => change({ preset }), show: themeTile, kind: 'themes' })),
    section(words.layout, group({ name: 'layout', label: words.layout, options: LAYOUTS, now: () => look.layout, choose: (layout) => change({ layout }), show: (value) => [make('span', { class: `scheme ${value}`, 'aria-hidden': 'true' }, make('i')), make('b', {}, words.layouts[value])], kind: 'layouts' })),
    section(words.color, group({ name: 'mode', label: words.color, options: MODES, now: () => look.mode, choose: (mode) => change({ mode }), show: (value) => [make('span', {}, words.modes[value])] }), colors()),
    closedSection(),
    section(words.details,
      select(words.font, [['', words.own], ...(Object.keys(FONTS) as (keyof typeof FONTS)[]).map((name) => [name, words.fonts[name]] as const)], () => look.font, (font) => change({ font })),
      ...(Object.keys(SLIDERS) as Slider[]).map(slider),
      select(words.language, [['', words.pageLanguage], ...LOCALES.map((name) => [name, new Intl.DisplayNames([name], { type: 'language' }).of(name) ?? name] as const)], () => look.locale, (locale) => change({ locale }))),
    make('footer', {}, make('button', { type: 'button', click: () => change({ ...START }, 'start') }, words.reset), copyButton(words.link, () => location.href), make('p', { class: 'note' }, words.demo)),
  ),
  make('main', {}, stageSection(), codeSection()),
);
addEventListener('message', (event) => {
  if (event.origin === location.origin && event.data === 'stage') stageOf()?.show(look, scene);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
draw();
