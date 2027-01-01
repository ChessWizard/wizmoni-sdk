import { build } from 'esbuild';
import type { DOMWindow } from 'jsdom';
import { JSDOM, VirtualConsole } from 'jsdom';
import { fileURLToPath } from 'node:url';
import { cssText } from '../../scripts/css-text.mjs';
import type { Fetch } from '../../src/core/http';
import type { News, Order } from '../../src/core/lab/protocol';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export const LAB_VERSION = '1.2.3';

/** The two files a console loads, made from the sources. */
export const labScripts = async (): Promise<string[]> =>
  Promise.all(
    ([['src/cdn.ts', 'Wizmoni'], ['src/lab.ts', 'WizmoniLab']] as const).map(async ([entry, globalName]) => {
      const { outputFiles } = await build({ absWorkingDir: ROOT, entryPoints: [entry], bundle: true, format: 'iife', globalName, target: 'es2020', write: false, plugins: [cssText], define: { __SDK_VERSION__: JSON.stringify(LAB_VERSION) }, logLevel: 'warning' });
      return outputFiles[0]?.text ?? '';
    }),
  );

type Kind<T extends News['type']> = Extract<News, { type: T }>;

export interface Lab {
  window: DOMWindow;
  document: Document;
  news: News[];
  order(order: Order): void;
  /** Answers what the chat asks a real bot, as the console does with an API. */
  carry(api: Fetch): void;
  all<T extends News['type']>(type: T): Kind<T>[];
  /** Waits for news of a kind that fit. */
  heard<T extends News['type']>(type: T, fits?: (news: Kind<T>) => boolean, patienceMs?: number): Promise<Kind<T>>;
  end(): Promise<void>;
}

/** The simulator in a window of its own, with the other end of its port in the hands of the test. */
export async function openLab(scripts: readonly string[]): Promise<Lab> {
  const { window } = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://console.example.com/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  Object.assign(window, { Response, Headers, ReadableStream, TextEncoder, TextDecoder, structuredClone, fetch: () => Promise.reject(new TypeError('Nothing leaves a test.')) });
  for (const text of scripts) window.document.head.append(Object.assign(window.document.createElement('script'), { textContent: text }));
  const { port1, port2 } = new MessageChannel();
  const news: News[] = [];
  const waiting = new Set<() => void>();
  const left = new Map<string, AbortController>();
  let api: Fetch | null = null;
  const relay = async ({ id, method, url, headers, body }: Kind<'relay'>) => {
    if (!api) return;
    const control = new AbortController();
    left.set(id, control);
    const response = await api(url, { method, headers, body: body as BodyInit | undefined, signal: control.signal });
    lab.order({ type: 'answer', id, status: response.status, headers: [...response.headers] });
    const reader = response.body?.getReader();
    for (let part = await reader?.read(); reader && part && !part.done; part = await reader.read()) lab.order({ type: 'piece', id, bytes: part.value });
    lab.order({ type: 'end', id });
  };
  port1.onmessage = ({ data }: MessageEvent<News>) => {
    news.push(data);
    if (data.type === 'relay') void relay(data);
    if (data.type === 'forget') left.get(data.id)?.abort();
    waiting.forEach((look) => look());
  };
  const lab: Lab = {
    window,
    document: window.document,
    news,
    order: (order) => port1.postMessage(order),
    carry: (answering) => void (api = answering),
    all: (type) => news.filter((item): item is Kind<typeof type> => item.type === type),
    heard: (type, fits = () => true, patienceMs = 4_000) =>
      new Promise((resolve, reject) => {
        const look = () => {
          const found = lab.all(type).find(fits);
          if (!found) return;
          clearTimeout(limit);
          waiting.delete(look);
          resolve(found);
        };
        const limit = setTimeout(() => {
          waiting.delete(look);
          reject(new Error(`No fitting “${type}” came. The last news: ${JSON.stringify(news.slice(-4)).slice(0, 900)}`));
        }, patienceMs);
        waiting.add(look);
        look();
      }),
    end: async () => {
      window.document.querySelectorAll('wizmoni-chat').forEach((chat) => chat.destroy());
      port1.close();
      await new Promise((resolve) => setTimeout(resolve, 60));
      window.close();
    },
  };
  (window as unknown as { WizmoniLab: { start(port: unknown): void } }).WizmoniLab.start(port2);
  await lab.heard('ready');
  return lab;
}
