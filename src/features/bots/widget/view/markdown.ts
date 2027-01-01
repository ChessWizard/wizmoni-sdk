import { h, icon } from './dom';

export interface CopyWords {
  copy: string;
  copied: string;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const RULE = /^ {0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/;
const QUOTE = /^ {0,3}>\s?/;
const ITEM = /^(\s*)(?:([-*+•])|(\d{1,9})[.)])\s+(.*)$/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const ESCAPED = new Set('\\`*_{}[]()#+-.!~|<>');
const MOST_DEPTH = 8;
const ESCAPED_PIPE = '\u0000';

/** Only addresses a click may safely lead to. Everything else stays text. */
export function safeAddress(value: string): URL | null {
  const address = value.trim();
  if (!address || /^\/\//.test(address)) return null;
  try {
    const url = new URL(address, typeof location === 'undefined' ? 'https://localhost' : location.href);
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function link(address: string, label: (into: HTMLElement) => void): Node {
  const url = safeAddress(address);
  const anchor = h(url ? 'a' : 'span');
  label(anchor);
  if (!url || !(anchor instanceof HTMLAnchorElement)) return anchor;
  anchor.href = url.href;
  if (typeof location === 'undefined' || url.origin !== location.origin) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer nofollow';
    anchor.title = url.protocol === 'mailto:' || url.protocol === 'tel:' ? url.pathname : url.host;
  }
  return anchor;
}

function closing(text: string, from: number, mark: string): number {
  for (let at = text.indexOf(mark, from); at !== -1; at = text.indexOf(mark, at + 1)) {
    if (text[at - 1] === '\\' || /\s/.test(text[at - 1] ?? ' ')) continue;
    if (mark.length === 1 && (text[at + 1] === mark || text[at - 1] === mark)) {
      at += 1;
      continue;
    }
    if (mark.startsWith('_') && /\w/.test(text[at + mark.length] ?? '')) continue;
    return at;
  }
  return -1;
}

const MARKS: [string, 'strong' | 'em' | 'del'][] = [['**', 'strong'], ['__', 'strong'], ['~~', 'del'], ['*', 'em'], ['_', 'em']];
const BARE = /^https?:\/\/[^\s<>"'`]+/;

function bareAddress(text: string): string {
  let address = BARE.exec(text)?.[0] ?? '';
  for (;;) {
    const last = address.at(-1) ?? '';
    if ('.,;:!?*_~'.includes(last) && last) address = address.slice(0, -1);
    else if (last === ')' && !address.includes('(')) address = address.slice(0, -1);
    else return address;
  }
}

/** Writes one line of Markdown into an element: bold, italic, code and links. Pictures become links, because loading one would tell its server who reads it. */
export function writeInline(text: string, into: HTMLElement, depth = 0): void {
  let plain = '';
  let at = 0;
  const flush = () => {
    if (plain) into.append(plain);
    plain = '';
  };
  const add = (node: Node, to: number) => {
    flush();
    into.append(node);
    at = to;
  };
  while (at < text.length) {
    const char = text[at] as string;
    if (char === '\\' && ESCAPED.has(text[at + 1] ?? '')) {
      plain += text[at + 1];
      at += 2;
      continue;
    }
    if (char === '\n') {
      plain = plain.trimEnd();
      add(h('br'), at + 1);
      continue;
    }
    if (char === '`') {
      const mark = /^`+/.exec(text.slice(at, at + 9))?.[0] ?? '`';
      const end = text.indexOf(mark, at + mark.length);
      if (end !== -1) {
        add(h('code', {}, text.slice(at + mark.length, end).replace(/^ (.+) $/, '$1')), end + mark.length);
        continue;
      }
    }
    if (depth < MOST_DEPTH && (char === '[' || (char === '!' && text[at + 1] === '['))) {
      const from = at + (char === '!' ? 2 : 1);
      const middle = text.indexOf('](', from);
      const end = middle === -1 ? -1 : text.indexOf(')', middle + 2);
      const label = middle === -1 ? '' : text.slice(from, middle);
      if (end !== -1 && !label.includes('\n') && !/(?:^|[^\\])\[/.test(label)) {
        const address = text.slice(middle + 2, end).trim().replace(/^<|>$/g, '').replace(/\s+["'(].*$/, '');
        add(link(address, (into) => (label ? writeInline(label, into, depth + 1) : into.append(address))), end + 1);
        continue;
      }
    }
    if (char === '<') {
      const address = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/.exec(text.slice(at, at + 2_000))?.[1];
      if (address) {
        add(link(address, (into) => into.append(address.replace(/^mailto:/, ''))), at + address.length + 2);
        continue;
      }
    }
    if (char === 'h' && !/\w/.test(text[at - 1] ?? '')) {
      const address = bareAddress(text.slice(at, at + 2_000));
      if (address) {
        add(link(address, (into) => into.append(address.replace(/^https?:\/\//, '').replace(/\/$/, ''))), at + address.length);
        continue;
      }
    }
    const [mark, tag] = depth < MOST_DEPTH ? (MARKS.find(([known]) => text.startsWith(known, at)) ?? []) : [];
    if (mark && tag && !/\s/.test(text[at + mark.length] ?? ' ') && !(mark.startsWith('_') && /\w/.test(text[at - 1] ?? ''))) {
      const end = closing(text, at + mark.length + 1, mark);
      if (end !== -1) {
        const element = h(tag);
        writeInline(text.slice(at + mark.length, end), element, depth + 1);
        add(element, end + mark.length);
        continue;
      }
    }
    const step = mark?.length ?? 1;
    plain += text.slice(at, at + step);
    at += step;
  }
  flush();
}

/** What a person wrote: their words as they are, with links that can be clicked. */
export function writePlain(text: string, into: HTMLElement): void {
  text.split(/(https?:\/\/[^\s<>"'`]+)/).forEach((part, index) => {
    const address = index % 2 ? bareAddress(part) : '';
    if (address) into.append(link(address, (anchor) => anchor.append(address)), part.slice(address.length));
    else if (part) into.append(part);
  });
}

function startsBlock(line: string, next: string | undefined): boolean {
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || ITEM.test(line) || (line.includes('|') && next !== undefined && next.includes('-') && DIVIDER.test(next));
}

/** Cuts a text into its paragraphs, lists, tables and pieces of code. */
export function blocksOf(text: string): string[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: string[] = [];
  let at = 0;
  while (at < lines.length) {
    const line = lines[at] as string;
    if (!line.trim()) {
      at += 1;
      continue;
    }
    const from = at;
    const fence = FENCE.exec(line);
    at += 1;
    if (fence) {
      const mark = fence[1] as string;
      while (at < lines.length && !(lines[at] as string).trim().startsWith(mark)) at += 1;
      at += 1;
    } else if (ITEM.test(line)) {
      while (at < lines.length) {
        const next = lines[at] as string;
        if (!next.trim() ? !/^\s{2,}\S|^\s*(?:[-*+•]|\d{1,9}[.)])\s/.test(lines[at + 1] ?? '') : !ITEM.test(next) && !/^\s{2,}/.test(next)) break;
        at += 1;
      }
    } else if (QUOTE.test(line)) {
      while (at < lines.length && QUOTE.test(lines[at] as string)) at += 1;
    } else if (!HEADING.test(line) && !RULE.test(line)) {
      const table = line.includes('|') && DIVIDER.test(lines[at] ?? '') && (lines[at] ?? '').includes('-');
      while (at < lines.length && (lines[at] as string).trim() && (table ? (lines[at] as string).includes('|') : !startsBlock(lines[at] as string, lines[at + 1]))) at += 1;
    }
    blocks.push(lines.slice(from, at).join('\n'));
  }
  return blocks;
}

function cellsOf(line: string): string[] {
  return line
    .trim()
    .replace(/\\\|/g, ESCAPED_PIPE)
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim().replaceAll(ESCAPED_PIPE, '|'));
}

function codeBlock(source: string, words: CopyWords | null): HTMLElement {
  const lines = source.split('\n');
  const [, mark = '```', language = ''] = FENCE.exec(lines[0] as string) ?? [];
  const closed = lines.length > 1 && (lines.at(-1) as string).trim().startsWith(mark);
  const code = lines.slice(1, closed ? -1 : undefined).join('\n');
  if (!words) return h('pre', { tabindex: 0 }, h('code', { class: language ? `language-${language}` : null }, code));
  const button = h('button', { type: 'button', class: 'copy', 'aria-label': words.copy, title: words.copy, onclick: () => void copyText(code, button, words) }, icon('copy'));
  return h('div', { class: 'code', part: 'code' }, h('div', { class: 'code-head' }, h('span', {}, language), button), h('pre', { tabindex: 0 }, h('code', {}, code)));
}

/** Puts a text on the clipboard and shows on the button that it worked. */
export async function copyText(text: string, button: HTMLElement, words: CopyWords): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return;
  }
  button.replaceChildren(icon('finish'));
  button.setAttribute('aria-label', words.copied);
  setTimeout(() => {
    button.replaceChildren(icon('copy'));
    button.setAttribute('aria-label', words.copy);
  }, 1_600);
}

function list(source: string, words: CopyWords | null, depth: number): HTMLElement {
  const lines = source.split('\n');
  const first = ITEM.exec(lines[0] as string);
  const indent = first?.[1]?.length ?? 0;
  const ordered = Boolean(first?.[3]);
  const items: string[][] = [];
  for (const line of lines) {
    const item = ITEM.exec(line);
    if (item && (item[1] as string).length <= indent + 1) items.push([item[4] as string]);
    else items.at(-1)?.push(line.slice(Math.min(line.length - line.trimStart().length, indent + 4)));
  }
  const element = h(ordered ? 'ol' : 'ul', ordered && first?.[3] !== '1' ? { start: first?.[3] } : {});
  for (const [head = '', ...rest] of items) {
    const box = /^\[([ xX])\]\s+/.exec(head);
    const item = h('li', { class: box && 'task' });
    if (box) item.append(h('input', { type: 'checkbox', disabled: true, checked: box[1] !== ' ' }));
    const own: string[] = [box ? head.slice(box[0].length) : head];
    while (rest.length && (rest[0] as string).trim() && !startsBlock(rest[0] as string, rest[1])) own.push((rest.shift() as string).trim());
    writeInline(own.join('\n'), item);
    if (rest.some((line) => line.trim())) for (const block of blocksOf(rest.join('\n'))) item.append(writeBlock(block, words, depth + 1));
    element.append(item);
  }
  return element;
}

function table(source: string): HTMLElement {
  const [head = '', divider = '', ...rows] = source.split('\n');
  const sides = cellsOf(divider).map((cell) => (/^:.*:$/.test(cell) ? 'center' : cell.endsWith(':') ? 'end' : null));
  const row = (line: string, tag: 'th' | 'td') => {
    const element = h('tr');
    cellsOf(line).forEach((text, index) => {
      const cell = h(tag, { 'data-align': sides[index] });
      writeInline(text, cell);
      element.append(cell);
    });
    return element;
  };
  return h('div', { class: 'table', tabindex: 0 }, h('table', {}, h('thead', {}, row(head, 'th')), h('tbody', {}, ...rows.map((line) => row(line, 'td')))));
}

export function writeBlock(source: string, words: CopyWords | null, depth = 0): HTMLElement {
  const first = source.split('\n', 1)[0] as string;
  if (FENCE.test(first)) return codeBlock(source, words);
  const heading = HEADING.exec(first);
  if (heading) {
    const element = h(`h${Math.min(6, (heading[1] as string).length + 2)}` as 'h3');
    writeInline(heading[2] as string, element);
    return element;
  }
  if (RULE.test(first)) return h('hr');
  if (depth < MOST_DEPTH && QUOTE.test(first)) {
    const inner = source.split('\n').map((line) => line.replace(QUOTE, '')).join('\n');
    return h('blockquote', {}, ...blocksOf(inner).map((block) => writeBlock(block, words, depth + 1)));
  }
  if (depth < MOST_DEPTH && ITEM.test(first)) return list(source, words, depth);
  const lines = source.split('\n');
  if (first.includes('|') && lines[1]?.includes('-') && DIVIDER.test(lines[1])) return table(source);
  const element = h('p');
  writeInline(source.trim(), element);
  return element;
}

/** Tidies the end of a text that is still arriving, so that no half-written mark or address shows up and disappears again. */
export function settleTail(text: string): string {
  const blocks = blocksOf(text);
  const last = blocks.at(-1);
  if (!last || FENCE.test(last.split('\n', 1)[0] as string)) return text;
  const before = text.slice(0, text.lastIndexOf(last));
  if (/^\s*\|/.test(last) && !DIVIDER.test(last.split('\n')[1] ?? '')) return before;
  let tail = last
    .replace(/!?\[([^\]\n]*)\]\([^)\n]*$/, '$1')
    .replace(/!?\[([^\]\n]*)\]?$/, '$1')
    .replace(/(?:^|\n)\s*(?:[-*+]|\d+[.)]|#{1,6}|>)\s*$/, '')
    .replace(/[*_~`]+$/, '');
  if ((tail.match(/`/g)?.length ?? 0) % 2) tail += '`';
  else if ((tail.match(/\*\*/g)?.length ?? 0) % 2) tail = `${tail.trimEnd()}**`;
  return before + tail;
}

/** Shows Markdown as elements: HTML in it stays text and nothing is loaded. When the text grows, only the part that changed is written again. */
export class MarkdownView {
  private shown: string[] = [];

  /** Writes into the element you give, or into a new one. With words for it, code gets a button to copy it. */
  constructor(
    readonly element: HTMLElement = h('div', { class: 'markdown' }),
    private readonly words?: () => CopyWords,
  ) {}

  /** `growing` says that more is still coming, so a half-written mark at the end stays out of sight. */
  write(text: string, growing = false): void {
    const blocks = blocksOf(growing ? settleTail(text) : text);
    blocks.forEach((block, index) => {
      if (this.shown[index] === block) return;
      const next = writeBlock(block, this.words?.() ?? null);
      const known = this.element.children[index];
      if (known) known.replaceWith(next);
      else this.element.append(next);
    });
    while (this.element.children.length > blocks.length) this.element.lastElementChild?.remove();
    this.shown = blocks;
  }
}
