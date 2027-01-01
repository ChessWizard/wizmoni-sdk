#!/usr/bin/env node
/**
 * Prints the notes of a release from the two changelogs, and fails when one of them has none.
 *
 *   node scripts/release-notes.mjs 0.1.0-beta.1 [path of the script file, for its integrity hash]
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
export const CHANGELOGS = { en: 'CHANGELOG.md', tr: 'CHANGELOG.tr.md' };

export function releaseNotes(text, version) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  const body = (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
  return body.includes('- ') ? body : null;
}

/** A release page does not stand in the repository, so links into it have to be whole. */
export const wholeLinks = (text, base) => text.replace(/\]\((?!https?:|mailto:|#)([^)\s]+)\)/g, (_, path) => `](${base}/${path})`);

export const integrityOf = (content) => `sha384-${createHash('sha384').update(content).digest('base64')}`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const version = (process.argv[2] ?? JSON.parse(readFileSync(new URL('package.json', root), 'utf8')).version).replace(/^v/, '');
  const notes = Object.fromEntries(Object.entries(CHANGELOGS).map(([language, file]) => [language, releaseNotes(readFileSync(new URL(file, root), 'utf8'), version)]));
  const missing = Object.keys(CHANGELOGS).filter((language) => !notes[language]);
  if (missing.length) {
    console.error(`No release notes for ${version} in ${missing.map((language) => CHANGELOGS[language]).join(' and ')}: add a "## ${version}" section with its items.`);
    process.exit(1);
  }
  const base = `https://github.com/${process.env.GITHUB_REPOSITORY ?? 'ChessWizard/wizmoni-sdk'}/blob/v${version}`;
  const install = ['```bash', `npm install @wizmoni/sdk@${version}`, '```'];
  const script = process.argv[3] ? ['', 'Without a build step:', '', '```html', `<script async src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@${version}/dist/cdn/chat.js"`, `  integrity="${integrityOf(readFileSync(process.argv[3]))}" crossorigin="anonymous"`, '  data-api-url="…" data-bot="…" data-publishable-key="…"></script>', '```'] : [];
  process.stdout.write([wholeLinks(notes.en, base), '', ...install, ...script, '', `[Türkçe sürüm notları](${base}/CHANGELOG.tr.md)`, ''].join('\n'));
}
