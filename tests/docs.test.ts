import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Language } from '../scripts/docs-nav.mjs';
import { DOCS, LANGUAGES, SECTIONS, bodyOf, indexOf, pageOf, pathOf, summaryOf } from '../scripts/docs-nav.mjs';
import type { Sample } from './helpers/compiler';
import { problemsIn } from './helpers/compiler';

const ROOT = join(DOCS, '..');
const READMES = ['README.md', 'README.tr.md'];
const GUIDES = [...LANGUAGES.flatMap((language) => [...SECTIONS.map(({ slug }) => pathOf(language, slug)), join(DOCS, language, 'README.md')]), ...READMES.map((file) => join(ROOT, file))];
const OTHERS = ['CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'CLAUDE.md', 'AGENTS.md', 'CHANGELOG.md', 'CHANGELOG.tr.md', 'docs/README.md', 'examples/README.md'].map((file) => join(ROOT, file));
const pages = LANGUAGES.flatMap((language) => SECTIONS.map((section, at) => ({ language, section, at, name: `${language}/${section.slug}` })));
const PICTURES = 'https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/';
const nameOf = (file: string) => relative(ROOT, file);

function samplesOf(file: string): Sample[] {
  const lines = readFileSync(file, 'utf8').split('\n');
  const samples: Sample[] = [];
  let open: Sample | null = null;
  for (const [index, line] of lines.entries()) {
    const fence = /^```(\w*)/.exec(line);
    if (!fence) {
      if (open) open.code += `${line}\n`;
    } else if (open) {
      samples.push(open);
      open = null;
    } else open = { name: `${nameOf(file)}:${index + 1}`, language: fence[1] ?? '', code: '' };
  }
  return samples;
}

describe('the pages', () => {
  it.each(LANGUAGES)('are the same in every language: %s', (language) => {
    const found = readdirSync(join(DOCS, language), { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.md') && name !== 'README.md');
    expect(found.sort()).toEqual(SECTIONS.map(({ slug }) => `${slug}.md`).sort());
  });

  it.each(pages)('$name has its navigation, its title and a summary', ({ language, section, at }) => {
    const text = readFileSync(pathOf(language, section.slug), 'utf8');
    expect(text).toBe(pageOf(language, at));
    expect(bodyOf(text).split('\n')[0]).toBe(`# ${section[language]}`);
    expect(summaryOf(language, section.slug).length).toBeGreaterThan(40);
  });

  it.each(LANGUAGES)('are listed: %s', (language) => {
    expect(readFileSync(join(DOCS, language, 'README.md'), 'utf8')).toBe(indexOf(language));
  });

  it('say the same in both languages: headings, tables and code', () => {
    const shapeOf = (language: Language, slug: string) => {
      const text = bodyOf(readFileSync(pathOf(language, slug), 'utf8'));
      const outside = text.replace(/```[\s\S]*?```/g, '');
      return { headings: outside.match(/^#+/gm), rows: outside.match(/^\|/gm)?.length ?? 0, samples: samplesOf(pathOf(language, slug)).map((sample) => sample.language) };
    };
    for (const { slug } of SECTIONS) expect(shapeOf('tr', slug), slug).toEqual(shapeOf('en', slug));
  });
});

describe('the links', () => {
  const anchorsOf = (file: string) => {
    const titles = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').match(/^#+ .+$/gm) ?? [];
    return titles.map((title) => title.replace(/^#+ /, '').replace(/<[^>]+>/g, '').replace(/[`*]/g, '').trim().toLocaleLowerCase('en').replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').replace(/ /g, '-'));
  };

  it('lead somewhere', () => {
    const broken: string[] = [];
    for (const file of [...GUIDES, ...OTHERS]) {
      const text = readFileSync(file, 'utf8').replaceAll(PICTURES, './').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
      for (const [, address = ''] of text.matchAll(/(?:\]\(|(?:src|srcset|href)=")(?!https?:|mailto:)([^)\s"]+)[)"]/g)) {
        const [path = '', anchor] = address.split('#');
        const target = path ? join(dirname(file), path) : file;
        if (!existsSync(target)) broken.push(`${nameOf(file)} → ${address}`);
        else if (anchor && !anchorsOf(target).includes(decodeURIComponent(anchor))) broken.push(`${nameOf(file)} → ${address} (no such heading)`);
      }
    }
    expect(broken).toEqual([]);
  });
});

describe('the front page', () => {
  it('shows its pictures on npm as well, where addresses inside the repository lead nowhere', () => {
    const front = readFileSync(join(ROOT, 'README.md'), 'utf8');
    const pictures = [...front.matchAll(/(?:src|srcset)="([^"]+)"/g)].map(([, address = '']) => address);
    expect(pictures.length).toBeGreaterThan(6);
    expect(pictures.filter((address) => !address.startsWith('https://'))).toEqual([]);
  });
});

describe('the code in the guides', () => {
  it('fits the SDK', { timeout: 60_000 }, () => {
    const samples = GUIDES.flatMap(samplesOf).filter(({ language }) => language === 'ts' || language === 'tsx');
    expect(samples.length).toBeGreaterThan(60);
    expect(problemsIn(samples)).toEqual([]);
  });
});
