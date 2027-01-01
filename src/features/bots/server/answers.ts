import type { Answer, AskEvent, AskInput } from '../../../core/api/types';
import { WizmoniApiError, WizmoniConnectionError, WizmoniError } from '../../../core/errors';
import type { CallOptions, OnceOptions } from '../../../core/http';
import type { ServerApi } from './api';
import { sending } from './api';

const ANSWER_MS = 180_000;
const MOST_TURNS = 400;
const MOST_CHARACTERS = 2_500_000;

export type Turn = NonNullable<AskInput['history']>[number];
export type AskDetails = Omit<AskInput, 'question' | 'stream'>;
export type AskOptions = AskDetails & OnceOptions;
export type AskStreamOptions = AskDetails & CallOptions;

export function ask(api: ServerApi, botId: string, question: string, options: AskOptions = {}): Promise<Answer> {
  const { sent, rest } = sending(options);
  return api.call('bots.ask', { params: { botId }, body: { ...rest, question }, timeoutMs: ANSWER_MS, ...sent });
}

/**
 * An answer while it is written. Loop over it for every event, over `text()` for the words only,
 * or await `answer()` for the finished answer. It is read once.
 */
export class AnswerStream implements AsyncIterable<AskEvent> {
  private taken = false;
  private finished: Answer | null = null;

  constructor(private readonly open: () => AsyncIterable<AskEvent>) {}

  async *[Symbol.asyncIterator](): AsyncGenerator<AskEvent, void, undefined> {
    if (this.taken) throw new WizmoniError('This answer is already being read. Ask again for another one.');
    this.taken = true;
    for await (const event of this.open()) {
      if (event.type === 'error') throw new WizmoniApiError({ status: 502, ...event.error });
      if (event.type === 'answer') this.finished = event.answer;
      yield event;
    }
    if (!this.finished) throw new WizmoniConnectionError('The connection ended before the answer was finished.');
  }

  async *text(): AsyncGenerator<string, void, undefined> {
    for await (const event of this) if (event.type === 'delta') yield event.text;
  }

  /** The finished answer. Reads the stream to its end when nobody else does. */
  async answer(): Promise<Answer> {
    if (!this.taken) for await (const event of this) if (event.type === 'answer') break;
    if (!this.finished) throw new WizmoniError('The answer is not finished yet. Read the stream to its end first.');
    return this.finished;
  }

  /** The words as bytes, ready for a `Response` of your own server. */
  toReadableStream(): ReadableStream<Uint8Array> {
    const words = this.text();
    const encoder = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await words.next();
          if (done) controller.close();
          else controller.enqueue(encoder.encode(value));
        } catch (error) {
          controller.error(error);
        }
      },
      async cancel() {
        await words.return();
      },
    });
  }
}

export function askStream(api: ServerApi, botId: string, question: string, options: AskStreamOptions = {}): AnswerStream {
  const { sent, rest } = sending(options);
  return new AnswerStream(async function* () {
    for await (const { data } of api.stream('bots.ask', { params: { botId }, body: { ...rest, question, stream: true }, ...sent })) yield data;
  });
}

/** Questions that follow one another: it remembers what was said and sends it along. */
export class Talk {
  readonly history: Turn[];

  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
    private readonly details: Omit<AskDetails, 'history'> & { history?: readonly Turn[] } = {},
  ) {
    this.history = [...(details.history ?? [])];
  }

  async ask(question: string, options: OnceOptions = {}): Promise<Answer> {
    const answer = await ask(this.api, this.botId, question, { ...this.details, history: this.lately(question), ...options });
    this.keep(question, answer);
    return answer;
  }

  stream(question: string, options: CallOptions = {}): AnswerStream {
    const inner = askStream(this.api, this.botId, question, { ...this.details, history: this.lately(question), ...options });
    const keep = (answer: Answer) => this.keep(question, answer);
    return new AnswerStream(async function* () {
      for await (const event of inner) {
        if (event.type === 'answer') keep(event.answer);
        yield event;
      }
    });
  }

  private lately(question: string): Turn[] {
    let room = MOST_CHARACTERS - question.length;
    const kept: Turn[] = [];
    for (const turn of this.history.slice(-MOST_TURNS).reverse()) {
      room -= turn.content.length;
      if (room < 0) break;
      kept.unshift(turn);
    }
    return kept;
  }

  private keep(question: string, answer: Answer): void {
    this.history.push({ role: 'user', content: question });
    if (answer.text) this.history.push({ role: 'assistant', content: answer.text });
  }
}
