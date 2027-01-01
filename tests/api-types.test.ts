import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROUTES, SOURCE, TYPES, renderRoutes, renderTypes } from '../scripts/api-types.mjs';
import { CHAT_ROUTES, SERVER_ROUTES } from '../src/core/api/routes';

const api = JSON.parse(readFileSync(SOURCE, 'utf8')) as { paths: Record<string, Record<string, { operationId: string }>> };
const HINT = 'Run `npm run api:types`.';

describe('the types of the API', () => {
  it('are the ones of api/openapi.json', () => {
    expect(readFileSync(TYPES, 'utf8') === renderTypes(api), HINT).toBe(true);
    expect(readFileSync(ROUTES, 'utf8') === renderRoutes(api), HINT).toBe(true);
  });

  it('every address of the API can be reached from one of the two clients', () => {
    const described = Object.values(api.paths).flatMap((methods) => Object.values(methods).map(({ operationId }) => operationId));
    expect([...Object.keys(SERVER_ROUTES), ...Object.keys(CHAT_ROUTES)].sort()).toEqual(described.sort());
  });
});
