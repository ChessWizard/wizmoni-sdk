import type { ChatMode, WizmoniChatElement } from '@wizmoni/sdk/chat';
import { PRESET_NAMES, createChat } from '@wizmoni/sdk/chat';
import { createDemo } from '@wizmoni/sdk/demo';
import { MODES } from './look';
import { galleryLanguage, wordsIn } from './words';

const query = new URLSearchParams(location.search);
const language = galleryLanguage();
const words = wordsIn(language);
const header = document.querySelector('header') as HTMLElement;
const wall = document.querySelector('#wall') as HTMLElement;
const wanted = query.get('themes')?.split(',');
const pace = Number(query.get('pace') ?? 1);
const mode = MODES.find((name) => name === query.get('mode')) ?? 'auto';

function show(chats: readonly WizmoniChatElement[], next: ChatMode): void {
  document.documentElement.style.colorScheme = next === 'auto' ? 'light dark' : next;
  for (const chat of chats) chat.configure({ mode: next });
}

function link(text: string, href: string): HTMLAnchorElement {
  const anchor = document.createElement('a');
  anchor.textContent = text;
  anchor.href = href;
  return anchor;
}

document.documentElement.lang = language;
document.title = words.title;

const chats = PRESET_NAMES.filter((preset) => !wanted || wanted.includes(preset)).map((preset) => {
  const tile = document.createElement('article');
  const name = document.createElement('h2');
  const place = document.createElement('div');
  name.append(link(preset, `index.html?preset=${preset}&lang=${language}`));
  place.className = 'place';
  place.dataset.preset = preset;
  tile.append(name, place);
  wall.append(tile);
  return createChat({ ...createDemo({ language, thinkMs: 700 * pace, wordMs: 28 * pace }), target: place, layout: 'inline', preset, remember: false });
});

const title = document.createElement('h1');
title.textContent = words.wall;
const modes = document.createElement('fieldset');
modes.className = 'segments';
modes.append(
  ...MODES.map((name) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    Object.assign(input, { type: 'radio', name: 'mode', value: name, checked: name === mode });
    input.addEventListener('change', () => show(chats, name));
    label.append(input, words.modes[name]);
    return label;
  }),
);
header.append(title, modes, link(words.back, `index.html?lang=${language}`));
show(chats, mode);
if (query.has('talk')) for (const chat of chats) chat.ask(words.question);
