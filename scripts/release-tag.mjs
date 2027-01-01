#!/usr/bin/env node
/**
 * Says which npm tag a version is published under. `latest` is what people get without asking for a version:
 * every stable release, and prereleases for as long as there is no stable one.
 *
 *   node scripts/release-tag.mjs 0.1.0-beta.1 '["0.1.0-beta.1"]'
 */
import { fileURLToPath } from 'node:url';

const VERSION = /^\d+\.\d+\.\d+(?:-([a-z]+)(?:\.\d+)*)?$/i;

export function tagFor(version, published = []) {
  const match = VERSION.exec(version);
  if (!match) throw new Error(`"${version}" is not a version such as 1.2.3 or 1.2.3-beta.1`);
  const [, channel] = match;
  if (!channel) return 'latest';
  return published.some((known) => !known.includes('-')) ? channel.toLowerCase() : 'latest';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const known = [JSON.parse(process.argv[3] || '[]')].flat().filter((entry) => typeof entry === 'string');
  process.stdout.write(`${tagFor((process.argv[2] ?? '').replace(/^v/, ''), known)}\n`);
}
