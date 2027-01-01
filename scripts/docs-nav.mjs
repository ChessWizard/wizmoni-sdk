#!/usr/bin/env node
/**
 * Writes the navigation of the documentation: the top and bottom line of every page and the
 * index of each language. A page owns what is between them. Run it after adding, renaming or
 * reordering a page; tests/docs.test.ts fails while a page differs from what it would write.
 * A new section of the SDK is a group here and a folder in every language.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DOCS = join(ROOT, 'docs');
export const LANGUAGES = ['en', 'tr'];

export const GROUPS = [
  {
    en: 'The SDK',
    tr: 'SDK',
    pages: [
      { slug: '01-start', en: 'Getting started', tr: 'Başlangıç' },
      { slug: '02-server', en: 'On your server', tr: 'Sunucudan kullanım' },
      { slug: '03-security', en: 'Security and privacy', tr: 'Güvenlik ve gizlilik' },
    ],
  },
  {
    en: 'Bots',
    tr: 'Botlar',
    pages: [
      { slug: 'bots/01-overview', en: 'Bots', tr: 'Botlar' },
      { slug: 'bots/02-web-chat', en: 'The chat on your site', tr: 'Sitede sohbet' },
      { slug: 'bots/03-design', en: 'Design', tr: 'Tasarım' },
      { slug: 'bots/04-react', en: 'React and other frameworks', tr: 'React ve diğerleri' },
      { slug: 'bots/05-server', en: 'Bots from your server', tr: 'Sunucunuzdan botlar' },
      { slug: 'bots/06-channels', en: 'WhatsApp, Slack and Google Meet', tr: 'WhatsApp, Slack ve Google Meet' },
    ],
  },
  {
    en: 'For contributors',
    tr: 'Katkıda bulunanlar için',
    pages: [{ slug: '04-development', en: 'Working on the SDK', tr: "SDK'yi geliştirmek" }],
  },
];

export const SECTIONS = GROUPS.flatMap((group) => group.pages);

const WORDS = {
  en: { index: 'Documentation', previous: 'Previous', next: 'Next', page: 'Page', covers: 'What it covers', self: 'English', intro: 'Start with the first page. After that, each feature of wizmoni you can use from outside has a section of its own.' },
  tr: { index: 'Dokümantasyon', previous: 'Önceki', next: 'Sonraki', page: 'Sayfa', covers: 'Ne anlatıyor', self: 'Türkçe', intro: "İlk sayfayla başlayın. Ondan sonra, wizmoni'nin dışarıdan kullanabildiğiniz her özelliğinin kendi bölümü vardır." },
};

const TOP = ['<!-- nav -->', '<!-- /nav -->'];
const BOTTOM = ['<!-- foot -->', '<!-- /foot -->'];
const otherOf = (language) => (language === 'en' ? 'tr' : 'en');

/** The address of a file of the repository, as a page writes it. */
const from = (file, language) => (path) => posix.relative(posix.dirname(`docs/${language}/${file}`), path);

function topOf(file, language) {
  const other = otherOf(language);
  const to = from(file, language);
  const index = file === 'README.md' ? '' : `[${WORDS[language].index}](${to(`docs/${language}/README.md`)}) · `;
  return [TOP[0], `[wizmoni SDK](${to(language === 'en' ? 'README.md' : 'README.tr.md')}) · ${index}[${WORDS[other].self}](${to(`docs/${other}/${file}`)})`, TOP[1]].join('\n');
}

function bottomOf(at, language) {
  const words = WORDS[language];
  const to = from(`${SECTIONS[at].slug}.md`, language);
  const link = (section) => `[${section[language]}](${to(`docs/${language}/${section.slug}.md`)})`;
  const parts = [];
  if (SECTIONS[at - 1]) parts.push(`← ${words.previous}: ${link(SECTIONS[at - 1])}`);
  parts.push(`[${words.index}](${to(`docs/${language}/README.md`)})`);
  if (SECTIONS[at + 1]) parts.push(`${words.next}: ${link(SECTIONS[at + 1])} →`);
  return [BOTTOM[0], parts.join(' · '), BOTTOM[1]].join('\n');
}

/** What the page says itself, without the lines around it. */
export function bodyOf(text) {
  const start = text.indexOf(TOP[1]);
  const end = text.indexOf(BOTTOM[0]);
  return text.slice(start < 0 ? 0 : start + TOP[1].length, end < 0 ? undefined : end).trim();
}

export const pathOf = (language, slug) => join(DOCS, language, `${slug}.md`);

export function pageOf(language, at) {
  const { slug } = SECTIONS[at];
  return `${topOf(`${slug}.md`, language)}\n\n${bodyOf(readFileSync(pathOf(language, slug), 'utf8'))}\n\n${bottomOf(at, language)}\n`;
}

/** The first lines under the heading of a page; the index shows them. */
export function summaryOf(language, slug) {
  const [, ...rest] = bodyOf(readFileSync(pathOf(language, slug), 'utf8')).split('\n');
  return rest.find((line) => line.trim() && !/^[#<`|]/.test(line))?.trim() ?? '';
}

/** A summary as the index shows it: its links start from the folder of the page, not from the index. */
const shown = (language, slug) => summaryOf(language, slug).replace(/\]\((?!https?:|#)([^)]+)\)/g, (_, address) => `](${posix.join(posix.dirname(slug), address)})`);

export function indexOf(language) {
  const words = WORDS[language];
  const groups = GROUPS.flatMap((group) => [`## ${group[language]}`, '', `| ${words.page} | ${words.covers} |`, '|---|---|', ...group.pages.map((page) => `| [${page[language]}](${page.slug}.md) | ${shown(language, page.slug)} |`), '']);
  return [topOf('README.md', language), '', `# <img src="../assets/icon.png" alt="" width="30" align="top"> ${words.index}`, '', words.intro, '', ...groups].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let changed = 0;
  const write = (path, text) => {
    if (existsSync(path) && readFileSync(path, 'utf8') === text) return;
    writeFileSync(path, text);
    changed += 1;
  };
  for (const language of LANGUAGES) {
    SECTIONS.forEach((section, at) => write(pathOf(language, section.slug), pageOf(language, at)));
    write(join(DOCS, language, 'README.md'), indexOf(language));
  }
  console.log(`${changed} pages changed.`);
}
