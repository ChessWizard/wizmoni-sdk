import { isApiError } from './errors';
import { backoff, pause } from './pause';

export interface FollowOptions {
  signal: AbortSignal;
  /** Called when the line broke and is about to be opened again. */
  onRetry?: (error: unknown, waitMs: number) => void;
  /** Ends the wait before the next try early, for example when the device is online again. */
  wake?: (now: () => void) => () => void;
  mostMs?: number;
}

const FOR_GOOD = new Set(['authentication', 'permission', 'not_found', 'invalid_request']);

export function isForGood(error: unknown): boolean {
  return isApiError(error) && (FOR_GOOD.has(error.type) || (error.code === 'unexpected_response' && error.status < 500));
}

/** Keeps a stream open: when it ends or breaks it is opened again from where it was, unless the API refuses for good. */
export async function* follow<T>(open: () => AsyncIterable<T>, options: FollowOptions): AsyncGenerator<T, void, undefined> {
  const { signal, onRetry, wake, mostMs = 30_000 } = options;
  let failures = 0;
  while (!signal.aborted) {
    let reason: unknown = null;
    try {
      for await (const item of open()) {
        failures = 0;
        yield item;
      }
    } catch (error) {
      if (signal.aborted) return;
      if (isForGood(error)) throw error;
      reason = error;
    }
    if (signal.aborted) return;
    const asked = isApiError(reason) && reason.retryAfter !== null ? reason.retryAfter * 1000 : 0;
    const waitMs = Math.max(asked, backoff(failures, { first: reason ? 1_000 : 250, most: mostMs }));
    failures += 1;
    if (reason) onRetry?.(reason, waitMs);
    const early = new AbortController();
    const stop = () => early.abort();
    signal.addEventListener('abort', stop, { once: true });
    const forget = wake?.(stop);
    await pause(waitMs, early.signal).catch(() => undefined);
    signal.removeEventListener('abort', stop);
    forget?.();
  }
}
