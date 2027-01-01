import type { SERVER_ROUTES } from '../../../core/api/routes';
import { WizmoniError } from '../../../core/errors';
import type { Transport } from '../../../core/http';

export type ServerApi = Pick<Transport<typeof SERVER_ROUTES>, 'call' | 'file' | 'stream'>;

/** Refuses every call and says what is missing. A build may load your code before the settings are there, so this waits for the first call. */
export function refusing(missing: string): ServerApi {
  const refuse = (): never => {
    throw new WizmoniError(missing);
  };
  return { call: async () => refuse(), file: async () => refuse(), stream: refuse };
}

/** A moment as the API reads it. */
export function moment(value: string | Date | undefined): string | undefined {
  return value instanceof Date ? value.toISOString() : value;
}

/** Splits what belongs to the sending of a request from what belongs in it. */
export function sending<T extends object>(options: T): { sent: Pick<T, Extract<keyof T, SendingKey>>; rest: Omit<T, SendingKey> } {
  const sent: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(options)) (SENDING.has(name) ? sent : rest)[name] = value;
  return { sent: sent as Pick<T, Extract<keyof T, SendingKey>>, rest: rest as Omit<T, SendingKey> };
}

type SendingKey = 'signal' | 'timeoutMs' | 'maxRetries' | 'idempotencyKey';
const SENDING: ReadonlySet<string> = new Set<SendingKey>(['signal', 'timeoutMs', 'maxRetries', 'idempotencyKey']);
