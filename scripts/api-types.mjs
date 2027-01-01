#!/usr/bin/env node
/**
 * Writes the types and the route tables of the API from its OpenAPI file.
 *
 *   node scripts/api-types.mjs                       from api/openapi.json
 *   node scripts/api-types.mjs --from <file or url>  take a new OpenAPI file first
 *
 * tests/api-types.test.ts fails while src/core/api differs from what this would write.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = join(ROOT, 'api/openapi.json');
export const TYPES = join(ROOT, 'src/core/api/types.ts');
export const ROUTES = join(ROOT, 'src/core/api/routes.ts');

/** Lists of values that deserve a name of their own, and where the OpenAPI file keeps them. */
const NAMED = {
  ProblemType: ['Problem', 'error', 'type'],
  ProblemCode: ['Problem', 'error', 'code'],
  ChannelAbility: ['Channel', 'can'],
  NoticeTone: ['NoticeInput', 'tone'],
  TicketStatus: ['Ticket', 'status'],
  TicketPriority: ['Ticket', 'priority'],
  MeetingStatus: ['Meeting', 'status'],
  MeetingMode: ['Meeting', 'mode'],
  ChatPreset: ['ChatAppearance', 'preset'],
  ChatMode: ['ChatAppearance', 'mode'],
  ChatLayout: ['ChatAppearance', 'layout'],
  ChatCorner: ['ChatAppearance', 'corner'],
  ChatSnap: ['ChatAppearance', 'snap'],
  ChatDragPart: ['ChatAppearance', 'dragPart'],
  ChatPlaceMemory: ['ChatAppearance', 'rememberPlace'],
  ChatAvatarFit: ['ChatAppearance', 'avatarFit'],
  ChatAvatarShape: ['ChatAppearance', 'avatarShape'],
  ChatLauncherMotion: ['ChatAppearance', 'launcherMotion'],
  ChatOpening: ['ChatAppearance', 'opening'],
  ChatDevices: ['ChatAppearance', 'devices'],
  ChatPiece: ['ChatAppearance', 'hide'],
};

const HEAD = '/** Written by scripts/api-types.mjs from api/openapi.json. Run `npm run api:types` instead of editing it. */';
const nameOf = (ref) => ref.split('/').at(-1);
const keyOf = (values) => JSON.stringify([...values].sort());
let named = new Map();
let isSent = false;

function namedLists(api) {
  const { schemas } = api.components;
  const lists = new Map(Object.entries(schemas).flatMap(([name, schema]) => (schema.enum ? [[keyOf(schema.enum), name]] : [])));
  const extra = Object.entries(NAMED).flatMap(([name, [schema, ...path]]) => {
    let found = schemas[schema];
    for (const step of path) found = found?.properties?.[step];
    const values = found?.enum ?? found?.items?.enum;
    if (!values) throw new Error(`${name}: there is no list of values at ${[schema, ...path].join('.')}`);
    if (lists.has(keyOf(values))) return [];
    lists.set(keyOf(values), name);
    return [[name, values]];
  });
  return { lists, extra };
}

/** Schemas that only travel to the API. Their lists are read-only, so that one written `as const` fits too. */
function sentOnly(api) {
  const { schemas } = api.components;
  const reach = (value, found = new Set()) => {
    if (!value || typeof value !== 'object') return found;
    const name = value.$ref && nameOf(value.$ref);
    if (name && !found.has(name)) reach(schemas[name], found.add(name));
    for (const part of Object.values(value)) reach(part, found);
    return found;
  };
  const all = operations(api).map(({ operation }) => operation);
  const received = reach(all.map(({ responses }) => responses));
  return new Set([...reach(all.map(({ requestBody }) => requestBody))].filter((name) => !received.has(name)));
}

function whileSent(sent, write) {
  isSent = sent;
  const text = write();
  isSent = false;
  return text;
}

const literal = (value) => (typeof value === 'string' ? `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(value));
const field = (name) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : literal(name));
const indent = (text) => text.replace(/\n/g, '\n  ');

function summary(text) {
  return text ? `/** ${text.replace(/\*\//g, '*\\/').replace(/\s+/g, ' ').trim()} */\n` : '';
}

function union(parts) {
  const unique = [...new Set(parts)];
  return unique.length === 1 ? unique[0] : unique.join(' | ');
}

function objectType(schema) {
  const required = new Set(schema.required ?? []);
  const lines = Object.entries(schema.properties ?? {}).map(([name, value]) => `${summary(noteOf(/Id$/.test(name) ? { ...value, maxLength: undefined } : value))}${field(name)}${required.has(name) ? '' : '?'}: ${typeOf(value)};`);
  return lines.length ? `{\n  ${indent(lines.join('\n'))}\n}` : 'Record<string, never>';
}

function noteOf(schema) {
  const limits = [];
  if (schema.maxLength) limits.push(`up to ${schema.maxLength.toLocaleString('en-US')} characters`);
  if (schema.maxItems) limits.push(`up to ${schema.maxItems}`);
  if (typeof schema.minimum === 'number' && typeof schema.maximum === 'number' && Math.abs(schema.maximum) < 1e9) limits.push(`${schema.minimum} to ${schema.maximum}`);
  if (schema.default !== undefined && schema.default !== '' && !(Array.isArray(schema.default) && !schema.default.length) && typeof schema.default !== 'object') limits.push(`\`${schema.default}\` when left out`);
  const text = schema.description ?? '';
  if (!limits.length) return text;
  const tail = limits.join(', ');
  return text ? `${text.replace(/\.?$/, '.')} ${tail[0].toUpperCase()}${tail.slice(1)}.` : `${tail[0].toUpperCase()}${tail.slice(1)}.`;
}

export function typeOf(schema) {
  if (!schema || !Object.keys(schema).length) return 'unknown';
  if (schema.$ref) return nameOf(schema.$ref);
  if (schema.const !== undefined) return literal(schema.const);
  if (schema.enum) return named.get(keyOf(schema.enum)) ?? union(schema.enum.map(literal));
  const choices = schema.oneOf ?? schema.anyOf;
  if (choices) return union(choices.map(typeOf));
  if (Array.isArray(schema.type)) return union(schema.type.map((type) => typeOf({ ...schema, type })));
  if (schema.type === 'array') {
    const item = typeOf(schema.items ?? {});
    return `${isSent ? 'readonly ' : ''}${/ \| |^readonly /.test(item) && !item.startsWith('{') ? `(${item})` : item}[]`;
  }
  if (schema.type === 'object') {
    if (schema.properties) return objectType(schema);
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') return `Record<string, ${typeOf(schema.additionalProperties)}>`;
    return 'Record<string, unknown>';
  }
  if (schema.type === 'integer' || schema.type === 'number') return 'number';
  if (schema.type === 'boolean') return 'boolean';
  if (schema.type === 'null') return 'null';
  if (schema.type === 'string') return schema.format === 'binary' ? 'Blob' : 'string';
  return 'unknown';
}

function declaration(name, schema) {
  const note = summary(schema.description);
  if (schema.enum) return `${note}export type ${name} = ${union(schema.enum.map(literal))};`;
  if (schema.type === 'object' && schema.properties && !schema.oneOf && !schema.anyOf) return `${note}export interface ${name} ${objectType(schema)}`;
  const choices = schema.oneOf ?? schema.anyOf;
  if (choices && choices.length > 1) return `${note}export type ${name} =\n${choices.map((choice) => `  | ${indent(typeOf(choice.description && choice.properties?.type ? { ...choice, properties: { ...choice.properties, type: { ...choice.properties.type, description: choice.description } } } : choice))}`).join('\n')};`;
  return `${note}export type ${name} = ${typeOf(schema)};`;
}

function operations(api) {
  return Object.entries(api.paths).flatMap(([path, methods]) => Object.entries(methods).map(([method, operation]) => ({ name: operation.operationId, method: method.toUpperCase(), path, operation })));
}

function group(parameters, place) {
  const chosen = parameters.filter((item) => item.in === place);
  if (!chosen.length) return 'undefined';
  return `{ ${chosen.map((item) => `${field(item.name)}${item.required ? '' : '?'}: ${typeOf(item.schema)}`).join('; ')} }`;
}

function contentOf(response) {
  const content = response?.content ?? {};
  const stream = content['text/event-stream']?.['x-event'];
  const json = content['application/json']?.schema;
  return { response: json ? typeOf(json) : stream ? 'undefined' : 'Blob', stream: stream ? typeOf(stream) : 'undefined' };
}

export function renderTypes(api) {
  const { lists, extra } = namedLists(api);
  named = lists;
  const names = extra.map(([name, values]) => `export type ${name} = ${union(values.map(literal))};`);
  const sent = sentOnly(api);
  const schemas = Object.entries(api.components.schemas).map(([name, schema]) => whileSent(sent.has(name), () => declaration(name, schema)));
  const routes = operations(api).map(({ name, operation }) => {
    const parameters = operation.parameters ?? [];
    const { response, stream } = contentOf(operation.responses['200']);
    const body = operation.requestBody?.content?.['application/json']?.schema;
    return `${summary(operation.summary)}${literal(name)}: { params: ${group(parameters, 'path')}; query: ${group(parameters, 'query')}; body: ${body ? whileSent(true, () => typeOf(body)) : 'undefined'}; response: ${response}; stream: ${stream} };`;
  });
  return `${HEAD}\n\n${[...names, ...schemas].join('\n\n')}\n\nexport interface ApiRoutes {\n  ${indent(routes.join('\n'))}\n}\n\nexport type RouteName = keyof ApiRoutes;\n`;
}

export function renderRoutes(api) {
  const row = ({ name, method, path, operation }) => {
    const once = (operation.parameters ?? []).some((item) => item.in === 'header' && item.name === 'Idempotency-Key');
    return `  ${literal(name)}: { method: ${literal(method)}, path: ${literal(path)}${once ? ', once: true' : ''} },`;
  };
  const table = (title, rows) => `export const ${title} = {\n${rows.map(row).join('\n')}\n} as const satisfies Partial<Record<RouteName, RouteInfo>>;`;
  const all = operations(api);
  const chat = all.filter((item) => item.path.startsWith('/v1/chat/'));
  const server = all.filter((item) => !item.path.startsWith('/v1/chat/'));
  const shape = "export interface RouteInfo {\n  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';\n  path: string;\n  /** The API carries it out once for each Idempotency-Key, so it may be sent again after a lost connection. */\n  once?: boolean;\n}";
  return `${HEAD}\nimport type { RouteName } from './types';\n\n${shape}\n\n${table('SERVER_ROUTES', server)}\n\n${table('CHAT_ROUTES', chat)}\n`;
}

async function take(from) {
  const text = /^https?:/.test(from) ? await (await fetch(from)).text() : readFileSync(from, 'utf8');
  const api = JSON.parse(text);
  if (!api.openapi || !api.components?.schemas) throw new Error(`${from} is not an OpenAPI file.`);
  writeFileSync(SOURCE, `${JSON.stringify(api, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const at = process.argv.indexOf('--from');
  if (at !== -1) {
    const from = process.argv[at + 1];
    if (!from) throw new Error('Say where to take the OpenAPI file from: npm run api:pull -- ../wizmoni/docs/openapi.json');
    await take(from);
  }
  const api = JSON.parse(readFileSync(SOURCE, 'utf8'));
  writeFileSync(TYPES, renderTypes(api));
  writeFileSync(ROUTES, renderRoutes(api));
  console.log(`API types: ${Object.keys(api.components.schemas).length} schemas, ${operations(api).length} routes`);
}
