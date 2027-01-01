import { abortOf } from './errors';

export function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortOf(signal));
      return;
    }
    const stop = () => {
      clearTimeout(timer);
      reject(abortOf(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });
}

/** Grows with every try and differs a little each time, so that many clients do not come back at the same moment. */
export function backoff(attempt: number, { first = 500, most = 8_000 }: { first?: number; most?: number } = {}): number {
  return Math.round(Math.min(most, first * 2 ** attempt) * (0.75 + Math.random() * 0.5));
}
