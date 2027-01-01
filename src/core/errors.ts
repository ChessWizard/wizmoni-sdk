import type { Problem, ProblemCode, ProblemType } from './api/types';

const MARK: unique symbol = Symbol.for('wizmoni.sdk.error') as never;

/** Everything the SDK throws. Use `isApiError` to tell what the API refused and why. */
export class WizmoniError extends Error {
  readonly [MARK]: string = 'error';

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'WizmoniError';
  }
}

export type ApiErrorCode = ProblemCode | 'unexpected_response';

/** The API answered, and said no. `code` is stable; decide by it, not by the message. */
export class WizmoniApiError extends WizmoniError {
  override readonly [MARK] = 'api';
  readonly status: number;
  readonly type: ProblemType;
  readonly code: ApiErrorCode;
  /** The part of the request the problem is about. */
  readonly param: string | null;
  /** What Slack, WhatsApp, the meeting service or the assistant said. */
  readonly detail: string | null;
  /** Leads to the request in the log of the API server. */
  readonly requestId: string | null;
  /** Seconds to wait before the same request may succeed. */
  readonly retryAfter: number | null;

  constructor(facts: { status: number; type: ProblemType; code: ApiErrorCode; message: string; param?: string | null; detail?: string | null; requestId?: string | null; retryAfter?: number | null }) {
    super(facts.message);
    this.name = 'WizmoniApiError';
    this.status = facts.status;
    this.type = facts.type;
    this.code = facts.code;
    this.param = facts.param ?? null;
    this.detail = facts.detail ?? null;
    this.requestId = facts.requestId ?? null;
    this.retryAfter = facts.retryAfter ?? null;
  }
}

/** The API was not reached, or the connection broke before it had answered. */
export class WizmoniConnectionError extends WizmoniError {
  override readonly [MARK] = 'connection';
  readonly timedOut: boolean;

  constructor(message: string, options: { cause?: unknown; timedOut?: boolean } = {}) {
    super(message, options);
    this.name = 'WizmoniConnectionError';
    this.timedOut = options.timedOut ?? false;
  }
}

function markOf(error: unknown): unknown {
  return typeof error === 'object' && error !== null ? (error as Record<symbol, unknown>)[MARK] : undefined;
}

/** True for anything the SDK threw, also when two copies of the SDK are loaded. */
export function isWizmoniError(error: unknown): error is WizmoniError {
  return typeof markOf(error) === 'string';
}

/** True when the API refused the request; with codes, only when it was for one of those reasons. */
export function isApiError(error: unknown, ...codes: ApiErrorCode[]): error is WizmoniApiError {
  return markOf(error) === 'api' && (!codes.length || codes.includes((error as WizmoniApiError).code));
}

export function isConnectionError(error: unknown): error is WizmoniConnectionError {
  return markOf(error) === 'connection';
}

const TYPES: Record<number, ProblemType> = { 400: 'invalid_request', 401: 'authentication', 403: 'permission', 404: 'not_found', 409: 'conflict', 413: 'invalid_request', 415: 'invalid_request', 422: 'invalid_request', 429: 'rate_limit' };

export function secondsOf(header: string | null, now = Date.now()): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const at = Date.parse(header);
  return Number.isNaN(at) ? null : Math.max(0, Math.ceil((at - now) / 1000));
}

function problemIn(text: string): Problem['error'] | null {
  try {
    const { error } = JSON.parse(text) as Partial<Problem>;
    return error && typeof error.code === 'string' && typeof error.message === 'string' ? error : null;
  } catch {
    return null;
  }
}

/** Reads a refusal. What did not come from wizmoni, such as a proxy's own page, is told apart so a wrong address is easy to spot. */
export function apiError(status: number, text: string, headers: Pick<Headers, 'get'>, address: string): WizmoniApiError {
  const retryAfter = secondsOf(headers.get('retry-after'));
  const problem = problemIn(text);
  if (problem) return new WizmoniApiError({ status, ...problem, retryAfter });
  const hint = status === 404 ? 'Check that apiUrl leads to the API server of wizmoni and not only to the console.' : 'The answer did not come from wizmoni; something in between, such as a proxy, may have sent it.';
  return new WizmoniApiError({ status, type: TYPES[status] ?? (status >= 500 ? 'server' : 'invalid_request'), code: 'unexpected_response', message: `${address} answered ${status}. ${hint}`, requestId: headers.get('x-request-id'), retryAfter });
}

export function abortOf(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('The request was aborted.', 'AbortError');
}
