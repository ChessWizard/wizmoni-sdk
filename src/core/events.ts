import { WizmoniConnectionError, abortOf } from './errors';

export interface ServerEvent {
  id: string | null;
  data: string;
}

/** Turns the pieces of a text/event-stream into events, wherever the network cut them. */
export class EventParser {
  private rest = '';
  private id: string | null = null;
  private data: string[] = [];

  push(text: string): ServerEvent[] {
    const events: ServerEvent[] = [];
    this.rest += text;
    for (;;) {
      const end = this.rest.search(/\r\n|\n|\r/);
      if (end === -1) return events;
      const cut = this.rest[end] === '\r' && this.rest[end + 1] === '\n' ? 2 : 1;
      if (this.rest[end] === '\r' && end === this.rest.length - 1) return events;
      const line = this.rest.slice(0, end);
      this.rest = this.rest.slice(end + cut);
      const event = this.line(line);
      if (event) events.push(event);
    }
  }

  private line(line: string): ServerEvent | null {
    if (!line) {
      const event = this.data.length ? { id: this.id, data: this.data.join('\n') } : null;
      this.data = [];
      return event;
    }
    if (line.startsWith(':')) return null;
    const colon = line.indexOf(':');
    const name = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (name === 'data') this.data.push(value);
    else if (name === 'id') this.id = value;
    return null;
  }
}

/** The API writes at least every 15 seconds, so a longer silence means that nobody is there any more. */
export const SILENCE_MS = 45_000;

async function nextChunk(reader: ReadableStreamDefaultReader<Uint8Array>, silenceMs: number): Promise<ReadableStreamReadResult<Uint8Array>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const silence = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WizmoniConnectionError('The connection went silent.', { timedOut: true })), silenceMs);
  });
  try {
    return await Promise.race([reader.read(), silence]);
  } finally {
    clearTimeout(timer);
  }
}

export async function* readEvents(body: ReadableStream<Uint8Array>, options: { signal?: AbortSignal; silenceMs?: number } = {}): AsyncGenerator<ServerEvent, void, undefined> {
  const { signal, silenceMs = SILENCE_MS } = options;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = new EventParser();
  const stop = () => void reader.cancel().catch(() => undefined);
  signal?.addEventListener('abort', stop, { once: true });
  try {
    for (;;) {
      if (signal?.aborted) throw abortOf(signal);
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await nextChunk(reader, silenceMs);
      } catch (error) {
        if (signal?.aborted) throw abortOf(signal);
        throw error instanceof WizmoniConnectionError ? error : new WizmoniConnectionError('The connection broke while the answer was on its way.', { cause: error });
      }
      if (signal?.aborted) throw abortOf(signal);
      if (chunk.done) return;
      yield* parser.push(decoder.decode(chunk.value, { stream: true }));
    }
  } finally {
    signal?.removeEventListener('abort', stop);
    stop();
  }
}
