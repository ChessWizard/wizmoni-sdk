import { isApiError, isWizmoniError } from '../errors';
import type { Fetch } from '../http';
import type { Product, Words } from '../manifest';
import type { Call, Chapter, News, Order, Showing, ToldRequest } from './protocol';
import { LAB_PROTOCOL, PAGE_KINDS, PHONE_KINDS } from './protocol';
import { Watch } from './watch';

export interface Room {
  say(news: News): void;
  /** The same requests, told to the console. */
  told(fetch: Fetch): Fetch;
  /** Requests the console carries to the real API. */
  readonly relay: Fetch;
  /** Forgets what the made-up browser has stored. */
  forget(): void;
}

export interface Scene {
  show(showing: Showing): void;
  act(act: string, text?: string): void;
  /** What calls are made on. A `fetch` takes the place of the usual one. */
  target(on: Call['on'], fetch?: Fetch): object;
  before?(call: Call): void;
  /** One piece of what a call gives. */
  during?(call: Call, item: unknown): void;
  after?(call: Call, value: unknown): void;
}

export interface LabCheck {
  /** The same object for all that belong together, one after the other. */
  chapter: Omit<Chapter, 'checks'>;
  name: Words;
  /** What can be seen while it runs, for somebody who watches. */
  about?: Words;
  /** Throws when something is not as it should be. What it gives back is shown beside the name. */
  run: (watch: Watch) => Promise<string | void>;
}

/** What one product brings to the simulator. */
export interface LabProduct {
  id: string;
  parts: string[];
  open(room: Room): Scene;
  /** What is looked at to see whether everything the manifest says about it is so. */
  checks(said: Product): LabCheck[];
}

/** Only what can travel to the console: no functions, no elements. */
export function plain(value: unknown): unknown {
  if (value === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(value, (_, item: unknown) => (item instanceof Blob ? { size: item.size, type: item.type } : item))) as unknown;
  } catch {
    return Object.prototype.toString.call(value);
  }
}

function memory(): Storage {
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

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function requestOf(input: string, init: RequestInit): ToldRequest {
  const url = new URL(input);
  const body = init.body instanceof FormData ? Object.fromEntries([...init.body].map(([name, value]) => [name, typeof value === 'string' ? value : value.name])) : typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
  return { method: init.method ?? 'GET', path: `${url.pathname}${url.search}`, body, headers: Object.fromEntries(new Headers(init.headers)) };
}

export function failureOf(error: unknown): { message: string; code?: string; status?: number; detail?: string } {
  const message = error instanceof Error ? error.message : String(error);
  if (isApiError(error)) return { message, code: error.code, status: error.status, ...(error.detail ? { detail: error.detail } : {}) };
  return { message, ...(isWizmoniError(error) ? { code: error.name } : {}) };
}

/** Calls a method by its name, such as `whatsapp.send`, and gives what comes of it piece by piece or at once. */
export async function carryOut(target: object, { path, args, gives }: Call, { signal, item }: { signal: AbortSignal; item: (value: unknown) => void }): Promise<unknown> {
  const steps = path.split('.');
  const name = steps.pop() as string;
  const owner = steps.reduce<unknown>((at, step) => (at as Record<string, unknown> | undefined)?.[step], target) as Record<string, unknown> | undefined;
  const method = owner?.[name];
  if (typeof method !== 'function') throw new Error(`This version of the SDK has no ${path}().`);
  const inPieces = gives === 'events' || gives === 'answer';
  const given = [...args];
  if (inPieces) {
    const last = given.at(-1);
    if (isObject(last)) given[given.length - 1] = { ...last, signal };
    else given.push({ signal });
  }
  const result = (method as (...given: unknown[]) => unknown).apply(owner, given);
  if (!inPieces) return result;
  let read = 0;
  for await (const value of result as AsyncIterable<unknown>) {
    if (signal.aborted) break;
    read += 1;
    item(value);
  }
  return read;
}

function writeWith({ family, letters }: Extract<Order, { type: 'letters' }>): void {
  for (const { family: name, bytes, weight, range } of letters) document.fonts.add(new FontFace(name, bytes, { weight, unicodeRange: range }));
  document.documentElement.style.setProperty('--letters', family);
}

/** Starts the simulator in a page of its own. The console sends orders through the port and hears back through it. */
export function runLab(port: MessagePort, version: string, products: readonly LabProduct[]): void {
  const areas = { localStorage: memory(), sessionStorage: memory() };
  for (const [name, value] of Object.entries(areas)) Object.defineProperty(window, name, { value, configurable: true });
  const running = new Map<string, AbortController>();
  const watching = new Map<string, Watch>();
  const relayed = new Map<string, { answer: (order: Extract<Order, { type: 'answer' }>) => void; piece: (bytes: Uint8Array) => void; end: (error?: string) => void }>();
  let asked = 0;

  const say = (news: News) => port.postMessage(news);

  const relay: Fetch = (input, init) =>
    new Promise<Response>((resolve, reject) => {
      const id = `r${(asked += 1)}`;
      let body: ReadableStreamDefaultController<Uint8Array> | null = null;
      const { signal } = init;
      const leave = () => {
        relayed.delete(id);
        signal?.removeEventListener('abort', stop);
        say({ type: 'forget', id });
      };
      const stop = () => {
        leave();
        const reason = new DOMException('The request was aborted.', 'AbortError');
        if (body) body.error(reason);
        else reject(reason);
      };
      if (signal?.aborted) return stop();
      signal?.addEventListener('abort', stop, { once: true });
      relayed.set(id, {
        answer: ({ status, headers }) => {
          const isEmpty = status === 204 || status === 304;
          const stream = new ReadableStream<Uint8Array>({ start: (controller) => void (body = controller), cancel: leave });
          resolve(new Response(isEmpty ? null : stream, { status, headers }));
        },
        piece: (bytes) => body?.enqueue(bytes),
        end: (error) => {
          relayed.delete(id);
          signal?.removeEventListener('abort', stop);
          if (error === undefined) body?.close();
          else if (body) body.error(new TypeError(error));
          else reject(new TypeError(error));
        },
      });
      const { body: sent } = init;
      say({ type: 'relay', id, method: init.method ?? 'GET', url: input, headers: [...new Headers(init.headers)], ...(sent instanceof FormData ? { body: [...sent] } : typeof sent === 'string' ? { body: sent } : {}) });
    });

  const told =
    (fetch: Fetch): Fetch =>
    async (input, init) => {
      const id = `q${(asked += 1)}`;
      const began = performance.now();
      const ms = () => Math.round(performance.now() - began);
      say({ type: 'request', id, request: requestOf(input, init) });
      try {
        const response = await fetch(input, init);
        const isStream = response.headers.get('content-type')?.includes('text/event-stream');
        if (isStream || !response.headers.get('content-type')?.includes('json')) say({ type: 'requested', id, status: response.status, ms: ms() });
        else {
          const answer = (await response.clone().json().catch(() => undefined)) as unknown;
          say({ type: 'requested', id, status: response.status, ms: ms(), answer });
        }
        return response;
      } catch (error) {
        if (!init.signal?.aborted) say({ type: 'requested', id, status: null, ms: ms() });
        throw error;
      }
    };

  const room: Room = { say, told, relay, forget: () => Object.values(areas).forEach((area) => area.clear()) };
  const scenes = new Map<string, Scene>();
  let current: { product: LabProduct; scene: Scene } | null = null;

  const sceneOf = (id: string) => {
    const product = products.find((item) => item.id === id);
    if (!product) throw new Error(`This version of the SDK has no ${id}.`);
    const scene = scenes.get(id) ?? product.open(room);
    scenes.set(id, scene);
    return { product, scene };
  };

  async function call({ id, call: asking, isDry }: Extract<Order, { type: 'call' }>): Promise<void> {
    if (!current) return;
    const { scene } = current;
    const control = new AbortController();
    running.set(id, control);
    try {
      if (isDry) {
        const requests: ToldRequest[] = [];
        const noting: Fetch = (input, init) => {
          requests.push(requestOf(input, init));
          return Promise.reject(new DOMException('Only looked at.', 'AbortError'));
        };
        await carryOut(scene.target(asking.on, noting), asking, { signal: control.signal, item: () => undefined }).catch((error: unknown) => {
          if (!requests.length) throw error;
        });
        return say({ type: 'result', id, kind: 'request', requests });
      }
      scene.before?.(asking);
      const item = (piece: unknown) => {
        scene.during?.(asking, piece);
        say({ type: 'result', id, kind: 'item', value: plain(piece) });
      };
      const value = await carryOut(scene.target(asking.on), asking, { signal: control.signal, item });
      if (asking.gives === 'events' || asking.gives === 'answer') return say({ type: 'result', id, kind: 'done' });
      scene.after?.(asking, value);
      say({ type: 'result', id, kind: 'value', value: plain(value) });
    } catch (error) {
      if (control.signal.aborted) say({ type: 'result', id, kind: 'done' });
      else say({ type: 'result', id, kind: 'failed', error: failureOf(error) });
    } finally {
      running.delete(id);
    }
  }

  async function check({ id, product: said, speed, language = 'en', only }: Extract<Order, { type: 'check' }>): Promise<void> {
    const control = new AbortController();
    const watch = new Watch(speed ?? null, language, control.signal);
    running.set(id, control);
    watching.set(id, watch);
    const checks = products.find((product) => product.id === said.id)?.checks(said) ?? [];
    const chapters = [...new Set(checks.map(({ chapter }) => chapter))];
    say({ type: 'checking', id, count: checks.length, chapters: chapters.map((chapter) => ({ ...chapter, checks: checks.filter((one) => one.chapter === chapter).map(({ name, about }) => ({ name, ...(about ? { about } : {}) })) })) });
    let before: LabCheck['chapter'] | null = null;
    for (const [index, { chapter, name, run }] of checks.entries()) {
      if (control.signal.aborted) break;
      if (only && !only.includes(index)) continue;
      say({ type: 'trying', id, index });
      if (chapter !== before) await watch.introduce(chapter, `${chapters.indexOf(chapter) + 1} / ${chapters.length}`);
      before = chapter;
      await watch.read();
      const began = performance.now();
      const done = (ok: boolean, detail?: string) => say({ type: 'check', id, index, check: { group: chapter.name, name, ok, ms: Math.round(performance.now() - began), ...(detail ? { detail } : {}) } });
      try {
        const detail = await run(watch);
        done(true, detail ?? undefined);
      } catch (error) {
        done(false, error instanceof Error ? error.message : String(error));
        await watch.look();
      }
      await watch.since(began);
    }
    watch.clear();
    watching.delete(id);
    running.delete(id);
    say({ type: 'checked', id });
  }

  port.onmessage = ({ data }: MessageEvent<Order>) => {
    try {
      if (data.type === 'show') {
        current = sceneOf(data.showing.product);
        current.scene.show(data.showing);
      } else if (data.type === 'act') current?.scene.act(data.act, data.text);
      else if (data.type === 'letters') writeWith(data);
      else if (data.type === 'call') void call(data);
      else if (data.type === 'stop') running.get(data.id)?.abort();
      else if (data.type === 'check') void check(data);
      else if (data.type === 'speed') watching.get(data.id)?.go(data.speed);
      else if (data.type === 'answer') relayed.get(data.id)?.answer(data);
      else if (data.type === 'piece') relayed.get(data.id)?.piece(data.bytes);
      else if (data.type === 'end') relayed.get(data.id)?.end(data.error);
    } catch (error) {
      say({ type: 'problem', message: error instanceof Error ? error.message : String(error) });
    }
  };
  addEventListener('click', (event) => {
    const link = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement && node.hasAttribute('href'));
    if (!link || event.defaultPrevented) return;
    event.preventDefault();
    say({ type: 'link', href: link.getAttribute('href') as string });
  });
  addEventListener('error', ({ message }) => say({ type: 'problem', message }));
  addEventListener('unhandledrejection', ({ reason }: PromiseRejectionEvent) => say({ type: 'problem', message: reason instanceof Error ? reason.message : String(reason) }));
  say({ type: 'ready', protocol: LAB_PROTOCOL, version, products: Object.fromEntries(products.map(({ id, parts }) => [id, parts])), pages: PAGE_KINDS, phones: PHONE_KINDS });
}
