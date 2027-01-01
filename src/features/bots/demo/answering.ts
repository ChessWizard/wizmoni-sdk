import type { ProblemCode, ProblemType } from '../../../core/api/types';

/** The demo says no the way the API does. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly type: ProblemType,
    readonly code: ProblemCode,
    message: string,
    readonly more: { retryAfter?: number; param?: string } = {},
  ) {
    super(message);
  }
}

export const missing = (code: ProblemCode, what: string) => new Refusal(404, 'not_found', code, `There is no such ${what}.`);

const PING_MS = 15_000;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });

export function refused({ status, type, code, message, more: { retryAfter, param } }: Refusal): Response {
  return json({ error: { type, code, message, ...(param ? { param } : {}), requestId: 'req_demo' } }, status, retryAfter ? { 'retry-after': String(retryAfter) } : {});
}

export function bodyOf<T>(body: unknown): T {
  return JSON.parse(typeof body === 'string' ? body : '{}') as T;
}

export function page<T>(rows: T[], url: URL): { items: T[]; next: string | null } {
  const from = Number(url.searchParams.get('cursor') ?? 0);
  const limit = Number(url.searchParams.get('limit') ?? 20);
  return { items: rows.slice(from, from + limit), next: from + limit < rows.length ? String(from + limit) : null };
}

export type Emit<T> = (event: T) => void;

/** Server-sent events that end when the work is done or nobody listens any more. */
export function streamed<T>(work: (emit: Emit<T>) => Promise<void>, first: T[] = [], left?: (emit: Emit<T>) => void): Response {
  const encoder = new TextEncoder();
  let gone = false;
  let ping: ReturnType<typeof setInterval> | undefined;
  let emit: Emit<T> = () => undefined;
  const end = () => {
    gone = true;
    clearInterval(ping);
    left?.(emit);
  };
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => {
        if (!gone) controller.enqueue(encoder.encode(text));
      };
      emit = (event) => send(`data: ${JSON.stringify(event)}\n\n`);
      send(': open\n\n');
      first.forEach(emit);
      ping = setInterval(() => send(': ping\n\n'), PING_MS);
      void work(emit).finally(() => {
        if (gone) return;
        end();
        controller.close();
      });
    },
    cancel: end,
  });
  return new Response(body, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
}

/** Stays open until the reader goes. */
export const untilLeft = (signal: AbortSignal | null | undefined) => new Promise<void>((resolve) => signal?.addEventListener('abort', () => resolve()));
