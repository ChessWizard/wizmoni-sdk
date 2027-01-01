import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHANGELOGS, integrityOf, releaseNotes, wholeLinks } from '../scripts/release-notes.mjs';
import { tagFor } from '../scripts/release-tag.mjs';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json')) as { version: string };

describe('the notes of a release', () => {
  const log = '# Changelog\n\n## 1.1.0\n\n- New\n\n### Fixed\n\n- Old\n\n## 1.0.0\n\nNothing to list.\n';

  it('are its section of the changelog, if something is listed there', () => {
    expect(releaseNotes(log, '1.1.0')).toBe('- New\n\n### Fixed\n\n- Old');
    expect(releaseNotes(log, '1.0.0')).toBeNull();
    expect(releaseNotes(log, '1.1')).toBeNull();
  });

  it.each(Object.values(CHANGELOGS))('exist for the version of the package in %s', (file) => {
    expect(releaseNotes(read(file), version)).not.toBeNull();
  });

  it('link into the repository with whole addresses', () => {
    expect(wholeLinks('[a](docs/en/01-start.md#x) [b](https://example.com) [c](#d)', 'https://git.example.com/blob/v1')).toBe('[a](https://git.example.com/blob/v1/docs/en/01-start.md#x) [b](https://example.com) [c](#d)');
  });

  it('carry the hash browsers check the script with', () => {
    expect(integrityOf('chat')).toBe(`sha384-${createHash('sha384').update('chat').digest('base64')}`);
  });
});

describe('the version', () => {
  it('is the same in package-lock.json', () => {
    const lock = JSON.parse(read('package-lock.json')) as { version: string; packages: Record<string, { version: string }> };
    expect([lock.version, lock.packages['']?.version]).toEqual([version, version]);
  });

  it.each([
    ['0.1.0-beta.1', [], 'latest'],
    ['0.1.0-beta.2', ['0.0.0-stage', '0.1.0-beta.1'], 'latest'],
    ['1.0.0', ['0.1.0-beta.2'], 'latest'],
    ['1.1.0-beta.1', ['0.1.0-beta.2', '1.0.0'], 'beta'],
    ['2.0.0-RC.1', ['1.0.0'], 'rc'],
  ])('%s after %j is published under %s', (next, published, tag) => {
    expect(tagFor(next, published)).toBe(tag);
  });

  it('has to look like one', () => {
    expect(() => tagFor('1.0')).toThrow(/is not a version/);
  });
});
