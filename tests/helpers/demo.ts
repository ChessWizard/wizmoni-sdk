import { vi } from 'vitest';
import type { ChatClientOptions } from '../../src/chat';
import { ChatClient } from '../../src/chat';
import type { DemoOptions } from '../../src/demo';
import { DemoServer } from '../../src/demo';
import type { Fetch } from '../../src/core/http';

export function memoryStorage(): Storage {
  const kept = new Map<string, string>();
  return {
    get length() {
      return kept.size;
    },
    clear: () => kept.clear(),
    getItem: (key) => kept.get(key) ?? null,
    key: (index) => [...kept.keys()][index] ?? null,
    removeItem: (key) => void kept.delete(key),
    setItem: (key, value) => void kept.set(key, String(value)),
  };
}

export interface Asked {
  method: string;
  path: string;
  headers: Headers;
  body: unknown;
}

/** A demo server whose requests are written down, and whose answers a test may replace. */
export function watchedDemo(options: DemoOptions = {}) {
  const server = new DemoServer({ thinkMs: 0, wordMs: 0, person: null, ...options });
  const asked: Asked[] = [];
  const instead: { when: (asked: Asked) => boolean; answer: (real: () => Promise<Response>) => Response | Promise<Response> }[] = [];
  const fetch: Fetch = async (input, init) => {
    const url = new URL(input);
    const request: Asked = { method: init.method ?? 'GET', path: `${url.pathname.replace('/v1/chat', '')}${url.search}`, headers: new Headers(init.headers), body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : init.body };
    asked.push(request);
    const at = instead.findIndex(({ when }) => when(request));
    const real = () => server.fetch(input, init);
    return at === -1 ? real() : ((instead.splice(at, 1)[0] as (typeof instead)[number]).answer(real));
  };
  return {
    server,
    asked,
    paths: () => asked.map((request) => `${request.method} ${request.path.replace(/[cm]_[0-9a-f]{32}/g, 'ID')}`),
    /** Answers the next request that fits in its own way. */
    once: (when: (asked: Asked) => boolean, answer: (real: () => Promise<Response>) => Response | Promise<Response>) => void instead.push({ when, answer }),
    client: (more: Partial<ChatClientOptions> = {}) => new ChatClient({ ...server.setup, fetch, ...more }),
    fetch,
  };
}

export const isSend = (asked: Asked) => asked.method === 'POST' && asked.path === '/messages';

/** Lets a stream through until something was said in it, and then breaks the line. */
export async function cutAfter(real: () => Promise<Response>, text: string): Promise<Response> {
  const reader = ((await real()).body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let seen = '';
  return new Response(
    new ReadableStream<Uint8Array>({
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) return controller.close();
        seen += decoder.decode(value, { stream: true });
        controller.enqueue(value);
        if (seen.includes(text)) controller.error(new TypeError('network changed'));
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

export function quickTimers(): () => void {
  vi.useFakeTimers();
  vi.setTimerTickMode('nextTimerAsync');
  return () => vi.useRealTimers();
}
