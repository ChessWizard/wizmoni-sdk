import { el } from '../../../core/lab/pages';

const MARKS = { '*': 'b', _: 'i', '~': 's' } as const;
const BOLD = '\u0001';

const isLetter = (value: string | undefined) => value !== undefined && /[\p{L}\p{N}]/u.test(value);
const isSpace = (value: string | undefined) => value === undefined || /\s/.test(value);

function closing(text: string, from: number, mark: string): number {
  for (let at = from + 1; at < text.length; at += 1) {
    if (text[at] === '\n') return -1;
    if (text[at] === mark && at > from + 1 && !isSpace(text[at - 1]) && !isLetter(text[at + 1])) return at;
  }
  return -1;
}

/** Writes a text the way WhatsApp shows it: *bold*, _italic_, ~struck~, `code` and addresses. */
export function written(text: string): Node[] {
  const nodes: Node[] = [];
  let plain = '';
  const add = (node: Node) => {
    if (plain) nodes.push(document.createTextNode(plain));
    plain = '';
    nodes.push(node);
  };
  for (let at = 0; at < text.length; ) {
    const rest = text.slice(at);
    const code = /^```([\s\S]+?)```/.exec(rest) ?? /^`([^`\n]+)`/.exec(rest);
    const address = code || isLetter(text[at - 1]) ? null : /^https?:\/\/[^\s<>]+[^\s<>.,;:!?)\]'"*_~]/i.exec(rest);
    const found = code ?? address;
    if (found) {
      add(code ? el('code', {}, code[1]) : el('a', { href: found[0] }, found[0]));
      at += found[0].length;
      continue;
    }
    const mark = text[at] as keyof typeof MARKS;
    const end = MARKS[mark] && !isLetter(text[at - 1]) && !isSpace(text[at + 1]) ? closing(text, at, mark) : -1;
    if (end > 0) {
      add(el(MARKS[mark], {}, ...written(text.slice(at + 1, end))));
      at = end + 1;
      continue;
    }
    plain += text[at];
    at += 1;
  }
  if (plain) nodes.push(document.createTextNode(plain));
  return nodes;
}

const inline = (line: string) =>
  line
    .split(/(`[^`]+`)/g)
    .map((part, index) =>
      index % 2
        ? part
        : part
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, address: string) => (/^https?:/i.test(address) && address !== label ? `${label} (${address})` : label))
            .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, stars?: string, lines?: string) => `${BOLD}${stars ?? lines}${BOLD}`)
            .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?!\w)/g, '$1_$2_')
            .replace(/~~(.+?)~~/g, '~$1~')
            .replaceAll(BOLD, '*'),
    )
    .join('');

/** An answer in Markdown as wizmoni sends it on WhatsApp, which knows marks of its own. */
export function forWhatsApp(markdown: string): string {
  let isCode = false;
  const lines = markdown.replace(/\r\n/g, '\n').split('\n').flatMap((line) => {
    if (/^\s*```/.test(line)) {
      isCode = !isCode;
      return ['```'];
    }
    if (isCode) return [line];
    if (/^\s*\|.*\|\s*$/.test(line)) return /^\s*\|?\s*:?-{2,}/.test(line) ? [] : [line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => inline(cell.trim())).filter(Boolean).join(' · ')];
    const heading = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) return [`*${inline(heading[1] as string).replace(/\*/g, '')}*`];
    if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) return [''];
    const item = /^(\s*)[-*+]\s+(.*)$/.exec(line);
    return [item ? `${item[1]}- ${inline(item[2] as string)}` : inline(line)];
  });
  return [...lines, ...(isCode ? ['```'] : [])].join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
