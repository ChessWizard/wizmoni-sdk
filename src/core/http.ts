import type { ApiRoutes, RouteName } from './api/types';
import type { RouteInfo } from './api/routes';
import { WizmoniApiError, WizmoniConnectionError, WizmoniError, abortOf, apiError, isApiError, isConnectionError } from './errors';
import { readEvents } from './events';
import { newId } from './id';
import { backoff, pause } from './pause';

export type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export interface TransportOptions {
  apiUrl: string;
  fetch?: Fetch;
  /** How long one try may take before the answer begins, in milliseconds. */
  timeoutMs?: number;
  /** How often a request that failed for a passing reason is sent again. */
  maxRetries?: number;
  /** Sent with every request. */
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
}

export interface CallOptions {
  /** Stops the request. */
  signal?: AbortSignal;
  /** How long one try may take, in milliseconds. */
  timeoutMs?: number;
  /** How often to try again after a failure that may pass. */
  maxRetries?: number;
}

export interface OnceOptions extends CallOptions {
  /** Your own id for this request. Sent again within a day, for example after your program restarted, it is carried out once. */
  idempotencyKey?: string;
}

type Need<T, K extends string> = undefined extends T ? { [P in K]?: undefined } : object extends T ? { [P in K]?: T } : { [P in K]: T };

export type CallInput<N extends RouteName> = Need<ApiRoutes[N]['params'], 'params'> &
  Need<ApiRoutes[N]['query'], 'query'> &
  Need<ApiRoutes[N]['body'], 'body'> &
  OnceOptions & { headers?: Record<string, string>; form?: FormData; again?: boolean };

const LONGEST_WAIT_S = 30;
const REFUSED_FOR_NOW: ReadonlySet<string> = new Set(['rate_limited', 'request_in_progress', 'unavailable']);

/** Whether the same request may be sent again: always when it was turned away at the door, otherwise only when doing it twice does no harm. */
export function mayRetry(error: unknown, harmless: boolean): boolean {
  if (isConnectionError(error)) return harmless;
  if (!isApiError(error)) return false;
  if ((error.retryAfter ?? 0) > LONGEST_WAIT_S) return false;
  if (REFUSED_FOR_NOW.has(error.code)) return true;
  return harmless && (error.status === 408 || error.code === 'internal' || (error.code === 'unexpected_response' && error.status >= 500));
}

export function apiAddress(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new WizmoniError(`apiUrl must be the full address of the API, such as https://wizmoni.example.com. It is "${value}".`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new WizmoniError(`apiUrl must start with https:// or http://. It is "${value}".`);
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '').replace(/\/v1$/, '');
}

function pathOf(path: string, params: Record<string, string> | undefined): string {
  return path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params?.[name];
    if (typeof value !== 'string' || !value) throw new WizmoniError(`${name} is missing.`);
    return encodeURIComponent(value);
  });
}

function queryOf(query: Record<string, unknown> | undefined): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) if (value !== undefined && value !== null && value !== '') search.set(name, `${value as string}`);
  const text = search.toString();
  return text ? `?${text}` : '';
}

interface Try {
  url: string;
  init: RequestInit;
  signal: AbortSignal | undefined;
  timeoutMs: number;
}

/** Sends typed requests to the routes it was given, waits and tries again when that is safe, and turns refusals into errors. */
export class Transport<R extends Partial<Record<RouteName, RouteInfo>>> {
  readonly apiUrl: string;
  private readonly send: Fetch;

  constructor(
    private readonly routes: R,
    private readonly options: TransportOptions,
  ) {
    this.apiUrl = apiAddress(options.apiUrl);
    const chosen = options.fetch ?? (globalThis.fetch);
    if (!chosen) throw new WizmoniError('This environment has no fetch. Pass one as the option "fetch".');
    this.send = options.fetch ? chosen : (input, init) => chosen(input, init);
  }

  call<N extends keyof R & RouteName>(name: N, input: CallInput<N>): Promise<ApiRoutes[N]['response']> {
    return this.request(name, input, 'application/json', async (response) => {
      const text = await response.text();
      try {
        return JSON.parse(text) as ApiRoutes[N]['response'];
      } catch {
        throw new WizmoniApiError({ status: response.status, type: 'server', code: 'unexpected_response', message: `${this.apiUrl} did not answer like the API of wizmoni. Check that apiUrl leads to the API server.` });
      }
    });
  }

  file<N extends keyof R & RouteName>(name: N, input: CallInput<N>): Promise<Blob> {
    return this.request(name, input, '*/*', (response) => response.blob());
  }

  async *stream<N extends keyof R & RouteName>(name: N, input: CallInput<N>): AsyncGenerator<{ id: string | null; data: NonNullable<ApiRoutes[N]['stream']> }, void, undefined> {
    const body = await this.request(name, input, 'text/event-stream', (response) => Promise.resolve(response.headers.get('content-type')?.includes('text/event-stream') ? response.body : null));
    if (!body) throw new WizmoniApiError({ status: 200, type: 'server', code: 'unexpected_response', message: `${this.apiUrl} did not answer with a stream. Check that apiUrl leads to the API server.` });
    for await (const event of readEvents(body, { signal: input.signal })) {
      let data: NonNullable<ApiRoutes[N]['stream']>;
      try {
        data = JSON.parse(event.data) as NonNullable<ApiRoutes[N]['stream']>;
      } catch {
        continue;
      }
      yield { id: event.id, data };
    }
  }

  private async request<N extends keyof R & RouteName, T>(name: N, input: CallInput<N>, accept: string, read: (response: Response) => Promise<T>): Promise<T> {
    const route = this.routes[name] as RouteInfo;
    const given = input as CallInput<RouteName> & { params?: Record<string, string>; query?: Record<string, unknown>; body?: unknown };
    const headers: Record<string, string> = { accept, ...this.options.headers, ...given.headers };
    let body: BodyInit | undefined;
    if (given.form) body = given.form;
    else if (given.body !== undefined) {
      body = JSON.stringify(given.body);
      headers['content-type'] = 'application/json';
    }
    if (route.once) headers['idempotency-key'] = given.idempotencyKey ?? newId();
    const init: RequestInit = { method: route.method, headers, cache: 'no-store', ...(body === undefined ? {} : { body }), ...(this.options.credentials ? { credentials: this.options.credentials } : {}) };
    const attempt: Try = { url: `${this.apiUrl}${pathOf(route.path, given.params)}${queryOf(given.query)}`, init, signal: given.signal, timeoutMs: given.timeoutMs ?? this.options.timeoutMs ?? 60_000 };
    const harmless = given.again ?? (route.method !== 'POST' || Boolean(route.once));
    const retries = given.maxRetries ?? this.options.maxRetries ?? 2;
    for (let tried = 0; ; tried += 1) {
      try {
        return await this.once(attempt, read);
      } catch (error) {
        if (given.signal?.aborted) throw abortOf(given.signal);
        if (tried >= retries || !mayRetry(error, harmless)) throw error;
        const asked = isApiError(error) && error.retryAfter !== null ? error.retryAfter * 1000 : 0;
        await pause(Math.max(asked, backoff(tried)), given.signal);
      }
    }
  }

  private async once<T>({ url, init, signal, timeoutMs }: Try, read: (response: Response) => Promise<T>): Promise<T> {
    if (signal?.aborted) throw abortOf(signal);
    const control = new AbortController();
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      control.abort();
    }, timeoutMs);
    const stop = () => control.abort();
    signal?.addEventListener('abort', stop, { once: true });
    try {
      const response = await this.send(url, { ...init, signal: control.signal });
      if (!response.ok) throw apiError(response.status, await response.text().catch(() => ''), response.headers, this.apiUrl);
      return await read(response);
    } catch (error) {
      if (error instanceof WizmoniError) throw error;
      if (signal?.aborted) throw abortOf(signal);
      if (late) throw new WizmoniConnectionError(`${this.apiUrl} did not answer within ${Math.round(timeoutMs / 1000)} seconds.`, { cause: error, timedOut: true });
      throw new WizmoniConnectionError(`${this.apiUrl} could not be reached.`, { cause: error });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
    }
  }
}
