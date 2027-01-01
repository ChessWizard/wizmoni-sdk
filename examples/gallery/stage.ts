import type { ChatSettings, WizmoniChatElement } from '@wizmoni/sdk/chat';
import { createChat } from '@wizmoni/sdk/chat';
import { createDemo } from '@wizmoni/sdk/demo';
import type { Look } from './look';
import { fromQuery, settingsOf } from './look';
import { galleryLanguage, wordsIn } from './words';

export const SCENES = ['start', 'talk', 'team', 'closed'] as const;
export type Scene = (typeof SCENES)[number];

declare global {
  interface Window {
    /** What the page around this one tells it to show. */
    stage?: { show(look: Look, scene?: Scene): void };
  }
}

const LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><style>@media (prefers-reduced-motion:no-preference){.glow{animation:glow 2.8s ease-in-out infinite}@keyframes glow{50%{opacity:.4}}}</style><path class="glow" d="M22 48h52l14 36H8z" fill="#ffd27a"/><path d="M45 44h6v36h-6z" fill="#5b3216"/><rect x="28" y="78" width="40" height="7" rx="3.5" fill="#5b3216"/><path d="M16 50a32 32 0 0 1 64 0z" fill="#ea580c"/><path d="M26 44a22 22 0 0 1 15-14" fill="none" stroke="#ffc59b" stroke-width="4" stroke-linecap="round"/></svg>')}`;

const query = new URLSearchParams(location.search);
const language = galleryLanguage();
const words = wordsIn(language);
const shop = document.querySelector('#shop') as HTMLElement;
const pace = Number(query.get('pace') ?? 1);

function make<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

function drawShop(): void {
  const { menu, heading, lead, button, ask, items, help, helpLead } = words.shop;
  shop.replaceChildren(
    make('header', {}, make('b', { class: 'logo' }, 'acme'), make('nav', {}, ...menu.map((item) => make('span', {}, item))), make('span', { class: 'basket' }, '2')),
    make('main', {}, make('section', { class: 'hero' }, make('div', {}, make('h1', {}, heading), make('p', {}, lead), make('button', { type: 'button', class: 'main' }, button), make('button', { type: 'button', 'data-wizmoni-ask': ask }, ask)), make('div', { class: 'lamp large', 'aria-hidden': 'true' }, make('i'))), make('section', { class: 'items' }, ...items.map((item, index) => make('article', { class: `item-${index}` }, make('div', { class: 'lamp', 'aria-hidden': 'true' }, make('i')), make('h3', {}, item), make('span', {}, `$${[89, 120, 64][index]}`))))),
    make('section', { class: 'help' }, make('div', {}, make('h2', {}, help), make('p', {}, helpLead)), make('div', { id: 'here' })),
  );
}

let chat: WizmoniChatElement | null = null;
let begunFor = '';
let acted: Scene | null = null;

function begin(locale: string): WizmoniChatElement {
  chat?.destroy();
  for (const name of Object.keys(localStorage)) if (name.startsWith('wizmoni:')) localStorage.removeItem(name);
  acted = null;
  chat = createChat({ ...createDemo({ language: locale || language, thinkMs: 700 * pace, wordMs: 28 * pace }), remember: false, selection: true, avatarUrl: '' });
  return chat;
}

function play(scene: Scene, element: WizmoniChatElement): void {
  if (scene === 'closed') return element.close();
  element.open();
  if (scene === acted) return;
  if (scene === 'start') element.client?.startNew();
  if (scene === 'talk' && acted !== 'team') element.ask(words.question);
  if (scene === 'team') element.ask(words.person);
  acted = scene;
}

function show(look: Look, scene?: Scene): void {
  const needs = `${look.locale} ${look.corner}`;
  const isNew = needs !== begunFor;
  begunFor = needs;
  const element = isNew || !chat ? begin(look.locale) : chat;
  const settings: Partial<ChatSettings> = settingsOf(look);
  document.documentElement.dataset.theme = look.mode === 'dark' ? 'dark' : look.mode === 'light' ? 'light' : (query.get('page') ?? '');
  document.body.dataset.layout = look.layout;
  const { client, apiUrl, bot, publishableKey, fetch, remember, selection } = element.options;
  element.options = { client, apiUrl, bot, publishableKey, fetch, remember, selection, ...settings, avatarUrl: settings.avatarUrl ? LOGO : '' };
  const place = look.layout === 'inline' ? (document.querySelector('#here') as HTMLElement) : document.body;
  if (element.parentElement !== place) place.append(element);
  if (scene) play(scene, element);
  else if (isNew) play('start', element);
}

document.documentElement.lang = language;
drawShop();
window.stage = { show };
if (query.has('scene') || window.parent === window) show(fromQuery(location.search), SCENES.find((scene) => scene === query.get('scene')) ?? 'start');
else window.parent.postMessage('stage', location.origin);
