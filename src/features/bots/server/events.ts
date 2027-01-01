import type { BotEvent, EventPage } from '../../../core/api/types';
import { follow } from '../../../core/follow';
import type { CallOptions } from '../../../core/http';
import type { ServerApi } from './api';

export type EventType = BotEvent['type'];
export type EventOf<T extends EventType> = Extract<BotEvent, { type: T }>;

export interface EventFilter {
  /** Only these kinds. Left out: every kind the key may read. */
  types?: readonly EventType[];
  /** Only of this bot. */
  bot?: string;
}

export interface EventStreamInput extends EventFilter {
  /** Go on after this event. Left out: starts with what happens from now on. */
  after?: string;
  signal?: AbortSignal;
  /** Called when the line broke and is about to be opened again. */
  onRetry?: (error: unknown, waitMs: number) => void;
}

export type EventHandlers = { [T in EventType]?: (event: EventOf<T>) => void | Promise<void> };

export interface SubscribeInput extends Omit<EventStreamInput, 'types'> {
  on: EventHandlers;
  /** Called after an event was handled. Keep the cursor and pass it as `after` when your program starts again, and nothing is missed. */
  onCursor?: (cursor: string) => void | Promise<void>;
  /** Called when one of your handlers threw. Left out: it is written to the console. */
  onError?: (error: unknown, event: BotEvent) => void | Promise<void>;
}

export interface Subscription {
  close(): void;
  /** Resolves when the subscription was closed, rejects when the API refused it for good. */
  readonly done: Promise<void>;
}

const wanted = ({ types, bot }: EventFilter) => ({ types: types?.length ? types.join(',') : undefined, bot });

/** What happens to the bots a key reaches: messages, hand-offs, tickets and meetings. Kept for seven days. */
export class Events {
  constructor(private readonly api: ServerApi) {}

  /** One page of events after a cursor, oldest first. Without `after` it is empty and its `cursor` is now. */
  list({ types, bot, after, limit, ...options }: EventFilter & { after?: string; limit?: number } & CallOptions = {}): Promise<EventPage> {
    return this.api.call('events.list', { query: { ...wanted({ types, bot }), after, limit }, ...options });
  }

  /** Events as they happen. Connects again by itself and goes on where it was. */
  async *stream({ types, bot, after, signal, onRetry }: EventStreamInput = {}): AsyncGenerator<BotEvent, void, undefined> {
    if (signal?.aborted) return;
    const stop = new AbortController();
    const abort = () => stop.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const filter = wanted({ types, bot });
    try {
      let cursor = after ?? (await this.api.call('events.list', { query: filter, signal: stop.signal })).cursor;
      const open = () => this.api.stream('events.listen', { query: { ...filter, after: cursor }, signal: stop.signal });
      for await (const { data } of follow(open, { signal: stop.signal, onRetry })) {
        cursor = data.id;
        yield data;
      }
    } catch (error) {
      if (!stop.signal.aborted) throw error;
    } finally {
      signal?.removeEventListener('abort', abort);
      stop.abort();
    }
  }

  /** Calls your handlers one event after another. An event counts as handled when its handler is done. */
  subscribe({ on, onCursor, onError, signal, ...input }: SubscribeInput): Subscription {
    const stop = new AbortController();
    const abort = () => stop.abort();
    if (signal?.aborted) stop.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const types = (Object.keys(on) as EventType[]).filter((type) => on[type]);
    const run = async () => {
      for await (const event of this.stream({ ...input, types, signal: stop.signal })) {
        try {
          await (on[event.type] as ((event: BotEvent) => void | Promise<void>) | undefined)?.(event);
        } catch (error) {
          if (onError) await onError(error, event);
          else console.error(`[wizmoni] The handler of ${event.type} failed for event ${event.id}.`, error);
        }
        await onCursor?.(event.id);
      }
    };
    const done = run().finally(() => signal?.removeEventListener('abort', abort));
    return { close: abort, done };
  }
}
