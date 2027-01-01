import type { Fetch } from '../../src/core/http';

export interface Seen {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown;
  signal: AbortSignal;
}

type Reply = Response | Promise<Response>;

export interface FakeApi {
  fetch: Fetch;
  seen: Seen[];
  /** Answers the next request, and after it the one given next. The last one stays. */
  next(...replies: ((seen: Seen) => Reply)[]): void;
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

export const problem = (status: number, type: string, code: string, headers: Record<string, string> = {}, more: Record<string, string> = {}) => json({ error: { type, code, message: `because ${code}`, requestId: 'req_12345678', ...more } }, status, headers);

const encoder = new TextEncoder();

/** A stream of server-sent events. `open` keeps the line open after the last one, `cut` breaks it. */
export function events(items: ({ id?: string; data: unknown } | string)[], end: 'close' | 'open' | 'cut' = 'close', onCancel?: () => void): Response {
  const lines = items.map((item) => (typeof item === 'string' ? item : `${item.id ? `id: ${item.id}\n` : ''}data: ${JSON.stringify(item.data)}\n\n`));
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of [': open\n\n', ...lines]) controller.enqueue(encoder.encode(line));
      if (end === 'close') controller.close();
      if (end === 'cut') setTimeout(() => controller.error(new TypeError('network changed')), 0);
    },
    cancel: onCancel,
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
}

export function fakeApi(...first: ((seen: Seen) => Reply)[]): FakeApi {
  const queue = [...first];
  const seen: Seen[] = [];
  return {
    seen,
    next: (...replies) => {
      queue.splice(0, queue.length, ...replies);
    },
    fetch: async (input, init) => {
      const url = new URL(input);
      const headers = Object.fromEntries(new Headers(init.headers).entries());
      const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : init.body;
      const request: Seen = { method: init.method ?? 'GET', path: url.pathname, query: Object.fromEntries(url.searchParams), headers, body, signal: init.signal as AbortSignal };
      seen.push(request);
      const reply = queue.length > 1 ? queue.shift() : queue[0];
      if (!reply) throw new Error(`nothing to answer ${request.method} ${request.path} with`);
      return reply(request);
    },
  };
}
