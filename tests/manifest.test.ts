import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Wizmoni } from '../src/index';
import { SERVER_ROUTES } from '../src/core/api/routes';
import { argumentsOf, samplesOf } from '../src/core/lab/arrange';
import type { HeadlessPart, ServerPart, WidgetPart } from '../src/core/manifest';
import { MANIFEST_FORMAT } from '../src/core/manifest';
import { manifest } from '../src/manifest';
import { OBSERVED } from '../src/features/bots/widget/settings';
import { LANGUAGES } from '../src/features/bots/widget/texts';
import { PRESETS, PRESET_NAMES } from '../src/features/bots/widget/theme/presets';
import { DEFAULTS, THEME_TOKENS, kebab } from '../src/features/bots/widget/theme/tokens';
import { problemsIn } from './helpers/compiler';

const said = manifest('1.2.3');
const [bots] = said.products as [(typeof said.products)[number]];
const chat = bots.parts.find((part): part is WidgetPart => part.kind === 'widget') as WidgetPart;
const own = bots.parts.find((part): part is HeadlessPart => part.kind === 'headless') as HeadlessPart;
const servers = bots.parts.filter((part): part is ServerPart => part.kind === 'server');

function walk(value: unknown, visit: (value: Record<string, unknown>, path: string) => void, path = ''): void {
  if (typeof value !== 'object' || value === null) return;
  if (!Array.isArray(value)) visit(value as Record<string, unknown>, path);
  for (const [name, item] of Object.entries(value)) walk(item, visit, `${path}.${name}`);
}

describe('the manifest', () => {
  it('names its version and the files a console needs', () => {
    expect(said).toMatchObject({ format: MANIFEST_FORMAT, package: '@wizmoni/sdk', version: '1.2.3', script: 'dist/cdn/chat.js', lab: 'dist/cdn/lab.js' });
    expect(JSON.parse(JSON.stringify(said))).toEqual(said);
  });

  it('says everything in both languages', () => {
    const missing: string[] = [];
    let count = 0;
    walk(said, (value, path) => {
      if (!('en' in value && 'tr' in value) || Object.keys(value).length !== 2) return;
      count += 1;
      if (!value.en || !value.tr) missing.push(path);
    });
    expect(count).toBeGreaterThan(300);
    expect(missing).toEqual([]);
  });

  it('sorts every part of a section into one group, and names pages that exist', () => {
    for (const product of said.products) {
      expect(product.groups.flatMap((group) => group.parts).sort(), product.id).toEqual(product.parts.map((part) => part.id).sort());
      expect(product.asks.length, product.id).toBeGreaterThan(0);
      for (const { guide } of [product, ...product.parts]) for (const language of ['en', 'tr']) expect(existsSync(`docs/${language}/${guide}.md`), `${language}/${guide}`).toBe(true);
    }
  });

  it('keeps the addresses of the console free', () => {
    const ids = said.products.map((product) => product.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^(?!versions$)[a-z][a-z-]*$/);
  });

  it('gives every part a name of its own', () => {
    const ids = bots.parts.map((part) => part.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the finished chat', () => {
  it('describes every option that can be written on the element', () => {
    const themes = new Set(THEME_TOKENS.map((token) => `theme-${kebab(token)}`));
    const plain = OBSERVED.filter((name) => name !== 'lang' && !themes.has(name.replace(/^data-/, '')) && (!name.startsWith('data-') || !OBSERVED.includes(name.slice(5))));
    const described = chat.options.flatMap((option) => (option.attribute ? [option.attribute] : []));
    expect([...described, chat.texts.option].sort()).toEqual([...plain].sort());
  });

  it('sorts every option and token into a group that exists', () => {
    const groups = new Set(chat.groups.map((group) => group.id));
    expect(chat.options.filter((option) => !groups.has(option.group) && !chat.connection.includes(option.name)).map((option) => option.name)).toEqual([]);
    const tokenGroups = new Set(chat.theme.groups.map((group) => group.id));
    expect(chat.theme.tokens.filter((token) => !tokenGroups.has(token.group)).map((token) => token.name)).toEqual([]);
  });

  it('only asks for an option when the one it depends on exists', () => {
    const names = new Set(chat.options.map((option) => option.name));
    for (const { name, when, choices, kind } of chat.options) {
      if (when) expect(names.has(when.option), name).toBe(true);
      if (kind === 'choice' && name !== 'preset') expect(choices?.length, name).toBeGreaterThan(1);
    }
  });

  it('says where a setting can be seen: closed only what stands on the page then', () => {
    const closed = chat.options.filter((option) => option.seen === 'closed');
    expect(closed.map((option) => option.name)).toEqual(expect.arrayContaining(['launcher', 'teaser']));
    for (const { name, when } of closed) expect(when, name).toBeDefined();
    expect(chat.theme.tokens.filter((token) => token.seen === 'closed').every((token) => /launcher|eye/i.test(token.name))).toBe(true);
    expect(chat.slots.map((slot) => slot.seen)).toEqual(['closed', 'open', 'open', 'open']);
  });

  it('has the themes as the chat draws them', () => {
    expect(chat.theme.tokens.map((token) => token.name).sort()).toEqual([...THEME_TOKENS].sort());
    for (const token of chat.theme.tokens) expect(token.fallback, token.name).toBe(DEFAULTS[token.name as keyof typeof DEFAULTS]);
    expect(chat.theme.presets.map((preset) => preset.value)).toEqual([...PRESET_NAMES]);
    expect(Object.keys(PRESETS).sort()).toEqual([...PRESET_NAMES].sort());
  });

  it('has the texts of every language', () => {
    expect(chat.texts.languages.map((language) => language.code)).toEqual(Object.keys(LANGUAGES));
    for (const { code, texts } of chat.texts.languages) expect(texts, code).toEqual(LANGUAGES[code as keyof typeof LANGUAGES]);
  });
});

describe('the designs to start from', () => {
  it('begin with their words, written as the chat has them', () => {
    for (const { id, words, files } of own.faces) {
      expect(words.length, id).toBeGreaterThan(3);
      for (const code of [files.code, files.react]) {
        const block = /^const words = \{\n([\s\S]*?)^\};$/m.exec(code)?.[1] ?? '';
        const written = [...block.matchAll(/^ {2}(\w+): '((?:[^'\\]|\\.)*)',$/gm)].map(([, name = '', text = '']) => [name, text]);
        expect(written, id).toEqual(words.map((name) => [name, LANGUAGES.en[name as keyof typeof LANGUAGES.en]]));
      }
    }
  });

  it('can be written in every language of the chat', () => {
    const needed = new Set(own.faces.flatMap((face) => face.words));
    expect(own.languages.map((language) => language.code)).toEqual(Object.keys(LANGUAGES));
    for (const { code, texts } of own.languages) expect(new Set(Object.keys(texts)), code).toEqual(needed);
  });

  it('carry no notes of ours into the code of others', () => {
    for (const { id, files } of own.faces) {
      for (const code of Object.values(files)) {
        expect(code.length, id).toBeGreaterThan(1_000);
        expect(/(?:^|\s)\/\/|\/\*/.test(code), id).toBe(false);
      }
    }
  });
});

describe('the calls of a server', () => {
  const wizmoni = new Wizmoni({ apiUrl: 'https://api.example.com', secretKey: 'wzsk_test' });
  const bot = wizmoni.bot('b1');
  const ONLY_IN_CODE = ['bot:get', 'bot:talk', 'bot:sessions.handler', 'client:bot', 'client:bots.get', 'client:events.subscribe'];

  const INNER = /:(?:(?:\w+\.)?(?:at|call|path)|conversations\.move|meet\.written)$/;

  const methodsOf = (owner: object, on: string): string[] => {
    const own = (value: object) => [...Object.keys(value), ...(Object.getPrototypeOf(value) === Object.prototype ? [] : Object.getOwnPropertyNames(Object.getPrototypeOf(value)))].filter((name) => name !== 'constructor' && typeof (value as Record<string, unknown>)[name] === 'function');
    const areas = Object.entries(owner).filter(([name, value]) => !['api', 'http', 'id'].includes(name) && typeof value === 'object' && value !== null);
    return [...own(owner).map((name) => `${on}:${name}`), ...areas.flatMap(([area, value]) => own(value as object).map((name) => `${on}:${area}.${name}`))];
  };

  it('are all there', () => {
    const described = servers.flatMap((part) => part.operations.map((operation) => `${operation.on}:${operation.call}`));
    const known = [...methodsOf(bot, 'bot'), ...methodsOf(wizmoni, 'client')].filter((name) => !INNER.test(name));
    expect(known.filter((name) => !described.includes(name) && !ONLY_IN_CODE.includes(name))).toEqual([]);
    expect(described.filter((name) => !known.includes(name))).toEqual([]);
  });

  it('say which request they make', () => {
    const routes = Object.values(SERVER_ROUTES).map((route) => `${route.method} ${route.path}`);
    for (const { call, http } of servers.flatMap((part) => part.operations)) expect(routes, call).toContain(`${http.method} ${http.path}`);
  });

  it('take their arguments in order, and leave out what nobody filled in', () => {
    const args = ['to', ['text', 'media']];
    expect(argumentsOf({ args }, { to: '+31612345678', text: 'Hi', media: '' })).toEqual(['+31612345678', { text: 'Hi' }]);
    expect(argumentsOf({ args }, { to: '+31612345678' })).toEqual(['+31612345678']);
    expect(argumentsOf({ args }, { text: 'Hi' })).toEqual([undefined, { text: 'Hi' }]);
    expect(argumentsOf({ args: [['limit', 'status']] }, { limit: 0, status: undefined })).toEqual([{ limit: 0 }]);
  });

  it('have a sample for everything they need', () => {
    for (const part of servers) {
      for (const { call, fields, args } of part.operations) {
        const filled = samplesOf(fields);
        expect(fields.filter((field) => field.required && filled[field.name] === undefined).map((field) => field.name), call).toEqual([]);
        const known = new Set(fields.map((field) => field.name));
        expect(args.flat().filter((name) => !known.has(name)), call).toEqual([]);
      }
    }
  });

  it('say the same in the other language of a console', () => {
    const shape = (value: unknown): unknown => (Array.isArray(value) ? value.map(shape) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)])) : typeof value);
    const fields = servers.flatMap((part) => part.operations.flatMap((item) => item.fields.map((field) => ({ name: `${item.call} ${field.name}`, field }))));
    const pairs = fields.flatMap(({ name, field }) => [{ name, one: field.sample, other: field.sampleIn?.tr }, ...(field.samples ?? []).map(({ value, valueIn }) => ({ name, one: value, other: valueIn?.tr }))]).filter(({ other }) => other !== undefined);
    expect(pairs.length).toBeGreaterThan(20);
    for (const { name, one, other } of pairs) {
      expect(shape(other), name).toEqual(shape(one));
      expect(other, name).not.toEqual(one);
    }
  });

  it('come with code that fits the SDK', { timeout: 60_000 }, () => {
    const samples = servers.flatMap((part) => part.snippets.map(({ id, code }) => ({ name: `${part.id}/${id}`, language: 'ts', code })));
    const chatSamples = [...chat.events, ...chat.methods].flatMap(({ name, sample }) => (sample ? [{ name: `chat/${name}`, language: 'ts', code: `declare function report(what: string): void;\ndeclare function handler(): void;\n${sample}` }] : []));
    expect(samples.length).toBeGreaterThan(5);
    expect(problemsIn([...samples, ...chatSamples])).toEqual([]);
  });
});
