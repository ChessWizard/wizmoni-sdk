import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SERVER_ROUTES } from '../src/core/api/routes';
import { WizmoniApiError, WizmoniConnectionError, isApiError, isConnectionError, isWizmoniError, secondsOf } from '../src/core/errors';
import { EventParser, readEvents } from '../src/core/events';
import { follow } from '../src/core/follow';
import type { TransportOptions } from '../src/core/http';
import { Transport, apiAddress } from '../src/core/http';
import { Listing } from '../src/core/listing';
import { events, fakeApi, json, problem } from './helpers/fake-api';

const API = 'https://wizmoni.example.com';

function transport(api: ReturnType<typeof fakeApi>, more: Partial<TransportOptions> = {}) {
  return new Transport(SERVER_ROUTES, { apiUrl: API, fetch: api.fetch, ...more });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setTimerTickMode('nextTimerAsync');
  return () => vi.useRealTimers();
});

describe('the address of the API', () => {
  it('is taken as people write it', () => {
    expect(apiAddress('https://wizmoni.example.com/')).toBe('https://wizmoni.example.com');
    expect(apiAddress(' https://wizmoni.example.com/v1/ ')).toBe('https://wizmoni.example.com');
    expect(apiAddress('http://localhost:3201')).toBe('http://localhost:3201');
    expect(apiAddress('https://example.com/bots')).toBe('https://example.com/bots');
  });

  it('is refused when it is not one', () => {
    expect(() => apiAddress('wizmoni.example.com')).toThrow(/full address/);
    expect(() => apiAddress('ftp://example.com')).toThrow(/https:\/\//);
  });
});

describe('a request', () => {
  it('fills the path and the query, and leaves out what is empty', async () => {
    const api = fakeApi(() => json({ items: [], next: null }));
    await transport(api).call('conversations.list', { params: { botId: 'bot/1' }, query: { channel: 'web', search: '', cursor: undefined, limit: 5 } });
    expect(api.seen[0]).toMatchObject({ method: 'GET', path: '/v1/bots/bot%2F1/conversations', query: { channel: 'web', limit: '5' } });
  });

  it('needs every part of its path', async () => {
    const api = fakeApi(() => json({}));
    await expect(transport(api).call('bots.get', { params: { botId: '' } })).rejects.toThrow('botId is missing');
    expect(api.seen).toHaveLength(0);
  });

  it('carries the same key again when it is sent again, so it is carried out once', async () => {
    const api = fakeApi(
      () => Promise.reject(new TypeError('fetch failed')),
      () => problem(500, 'server', 'internal'),
      () => json({ id: 'n1', room: 'C1', ts: '1' }),
    );
    await transport(api).call('slack.post', { params: { botId: 'b' }, body: { text: 'hi' } });
    const keys = api.seen.map((seen) => seen.headers['idempotency-key']);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/^[0-9a-f]{32}$/);
  });

  it('is not sent again when doing it twice could do harm', async () => {
    const api = fakeApi(() => Promise.reject(new TypeError('fetch failed')));
    const error = await transport(api)
      .call('meetings.leave', { params: { botId: 'b', meetingId: 'm' } })
      .catch((caught: unknown) => caught);
    expect(isConnectionError(error)).toBe(true);
    expect(api.seen).toHaveLength(1);
  });

  it('waits as long as the API asks for', async () => {
    const api = fakeApi(
      () => problem(429, 'rate_limit', 'rate_limited', { 'retry-after': '7' }),
      () => json({ items: [] }),
    );
    const started = Date.now();
    await transport(api).call('bots.list', {});
    expect(Date.now() - started).toBeGreaterThanOrEqual(7_000);
    expect(api.seen).toHaveLength(2);
  });

  it('gives up at once when the wait would be long, or when trying again cannot help', async () => {
    const daily = fakeApi(() => problem(429, 'rate_limit', 'daily_limit', { 'retry-after': '40000' }));
    await expect(transport(daily).call('bots.list', {})).rejects.toMatchObject({ code: 'daily_limit', retryAfter: 40_000 });
    expect(daily.seen).toHaveLength(1);
    const channel = fakeApi(() => problem(502, 'channel', 'channel_failed', {}, { detail: 'The number is not on WhatsApp.' }));
    await expect(transport(channel).call('whatsapp.send', { params: { botId: 'b' }, body: { to: '905550001122', message: { type: 'text', text: 'hi' } } })).rejects.toMatchObject({ type: 'channel', detail: 'The number is not on WhatsApp.' });
    expect(channel.seen).toHaveLength(1);
  });

  it('stops trying after the number of tries you allow', async () => {
    const api = fakeApi(() => problem(500, 'server', 'internal'));
    await expect(transport(api, { maxRetries: 1 }).call('bots.list', {})).rejects.toMatchObject({ code: 'internal', requestId: 'req_12345678' });
    expect(api.seen).toHaveLength(2);
    api.seen.length = 0;
    await expect(transport(api).call('bots.list', { maxRetries: 0 })).rejects.toBeInstanceOf(WizmoniApiError);
    expect(api.seen).toHaveLength(1);
  });

  it('says so when it takes too long', async () => {
    const api = fakeApi((seen) => new Promise((_, reject) => seen.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))));
    const error = await transport(api, { timeoutMs: 2_000, maxRetries: 0 })
      .call('bots.list', {})
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ name: 'WizmoniConnectionError', timedOut: true });
  });

  it('ends with your reason when you stop it', async () => {
    const api = fakeApi((seen) => new Promise((_, reject) => seen.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))));
    const stop = new AbortController();
    const asked = transport(api).call('bots.list', { signal: stop.signal });
    stop.abort(new Error('the visitor left'));
    await expect(asked).rejects.toThrow('the visitor left');
    expect(api.seen).toHaveLength(1);
    await expect(transport(api).call('bots.list', { signal: stop.signal })).rejects.toThrow('the visitor left');
    expect(api.seen).toHaveLength(1);
  });

  it('tells a wrong address from a refusal', async () => {
    const page = fakeApi(() => new Response('<html>Sign in</html>', { status: 200, headers: { 'content-type': 'text/html' } }));
    await expect(transport(page).call('bots.list', {})).rejects.toMatchObject({ code: 'unexpected_response', message: expect.stringContaining('did not answer like the API') as string });
    const missing = fakeApi(() => new Response('<html>404</html>', { status: 404 }));
    await expect(transport(missing).call('bots.list', {})).rejects.toMatchObject({ code: 'unexpected_response', type: 'not_found', message: expect.stringContaining('Check that apiUrl leads to the API server') as string });
  });
});

describe('errors', () => {
  it('are told apart by code, also when they come from another copy of the SDK', () => {
    const refused = new WizmoniApiError({ status: 409, type: 'conflict', code: 'whatsapp_window_closed', message: 'closed' });
    expect(isApiError(refused)).toBe(true);
    expect(isApiError(refused, 'whatsapp_window_closed')).toBe(true);
    expect(isApiError(refused, 'rate_limited')).toBe(false);
    expect(isWizmoniError(new WizmoniConnectionError('x'))).toBe(true);
    expect(isConnectionError(refused)).toBe(false);
    expect(isWizmoniError(new Error('x'))).toBe(false);
    const twin = Object.assign(new Error('x'), { [Symbol.for('wizmoni.sdk.error')]: 'api', code: 'rate_limited' });
    expect(isApiError(twin, 'rate_limited')).toBe(true);
  });

  it('read Retry-After as seconds or as a date', () => {
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(secondsOf('12', now)).toBe(12);
    expect(secondsOf('Thu, 01 Jan 2026 00:00:30 GMT', now)).toBe(30);
    expect(secondsOf('soon', now)).toBeNull();
    expect(secondsOf(null, now)).toBeNull();
  });
});

describe('server-sent events', () => {
  const text = ': open\n\nid: 7\ndata: {"a":1}\n\n: ping\n\ndata: one\ndata: two\r\n\r\nevent: x\ndata:tight\n\n';

  it('are the same however the network cuts them', () => {
    const whole = new EventParser().push(text);
    expect(whole).toEqual([
      { id: '7', data: '{"a":1}' },
      { id: '7', data: 'one\ntwo' },
      { id: '7', data: 'tight' },
    ]);
    for (let size = 1; size <= 9; size += 1) {
      const parser = new EventParser();
      const pieces = text.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')) ?? [];
      expect(pieces.flatMap((piece) => parser.push(piece))).toEqual(whole);
    }
  });

  it('keep letters whole that arrive in two pieces', async () => {
    const bytes = new TextEncoder().encode('data: İyi günler 👋\n\n');
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
        controller.close();
      },
    });
    const seen = [];
    for await (const event of readEvents(body)) seen.push(event.data);
    expect(seen).toEqual(['İyi günler 👋']);
  });

  it('end with an error when nobody writes any more, or the line breaks', async () => {
    const silent = events([{ data: 1 }], 'open').body as ReadableStream<Uint8Array>;
    await expect(
      (async () => {
        for await (const event of readEvents(silent, { silenceMs: 1_000 })) expect(event.data).toBe('1');
      })(),
    ).rejects.toMatchObject({ timedOut: true });
    const cut = events([{ data: 1 }], 'cut').body as ReadableStream<Uint8Array>;
    await expect(
      (async () => {
        for await (const event of readEvents(cut)) expect(event.data).toBe('1');
      })(),
    ).rejects.toSatisfy(isConnectionError);
  });
});

describe('a stream that is followed', () => {
  it('opens again after a break and ends when it is stopped', async () => {
    const stop = new AbortController();
    const lines = [
      () => (async function* () { yield 1; throw new WizmoniConnectionError('gone'); })(),
      () => (async function* () { yield 2; })(),
      () => (async function* () { yield 3; stop.abort(); })(),
    ];
    let opened = 0;
    const retries: unknown[] = [];
    const seen: number[] = [];
    for await (const item of follow(() => (lines[opened++] as (typeof lines)[number])(), { signal: stop.signal, onRetry: (error) => retries.push(error) })) seen.push(item);
    expect(seen).toEqual([1, 2, 3]);
    expect(opened).toBe(3);
    expect(retries).toHaveLength(1);
  });

  it('gives up when the API refuses for good', async () => {
    const revoked = new WizmoniApiError({ status: 401, type: 'authentication', code: 'key_revoked', message: 'revoked' });
    let opened = 0;
    const open = () =>
      (async function* () {
        opened += 1;
        yield await Promise.reject<number>(revoked);
      })();
    await expect(
      (async () => {
        for await (const item of follow(open, { signal: new AbortController().signal })) expect(item).toBeNull();
      })(),
    ).rejects.toBe(revoked);
    expect(opened).toBe(1);
  });

  it('comes back early when it is woken', async () => {
    const stop = new AbortController();
    let opened = 0;
    let wake: () => void = () => undefined;
    const open = () =>
      (async function* () {
        opened += 1;
        if (opened === 1) throw new WizmoniApiError({ status: 503, type: 'server', code: 'unavailable', message: 'down', retryAfter: 25 });
        yield opened;
        stop.abort();
      })();
    const started = Date.now();
    const run = (async () => {
      const seen: number[] = [];
      for await (const item of follow(open, { signal: stop.signal, wake: (now) => ((wake = now), () => undefined) })) seen.push(item);
      return seen;
    })();
    await vi.waitFor(() => expect(opened).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 10));
    wake();
    expect(await run).toEqual([2]);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe('a list', () => {
  const pages: Record<string, { items: number[]; next: string | null }> = { '': { items: [1, 2], next: 'a' }, a: { items: [3], next: 'b' }, b: { items: [4, 5], next: null } };
  const list = (asked: string[]) =>
    new Listing<number>((cursor) => {
      asked.push(cursor ?? '');
      return Promise.resolve(pages[cursor ?? ''] as { items: number[]; next: string | null });
    });

  it('reads nothing until it is used', async () => {
    const asked: string[] = [];
    const numbers = list(asked);
    expect(asked).toEqual([]);
    expect(await numbers).toEqual({ items: [1, 2], next: 'a' });
    expect(asked).toEqual(['']);
  });

  it('goes through every page, and no further than it has to', async () => {
    const asked: string[] = [];
    expect(await list(asked).all()).toEqual([1, 2, 3, 4, 5]);
    expect(asked).toEqual(['', 'a', 'b']);
    asked.length = 0;
    expect(await list(asked).all(3)).toEqual([1, 2, 3]);
    expect(asked).toEqual(['', 'a']);
    expect(await list([]).all(0)).toEqual([]);
  });
});
