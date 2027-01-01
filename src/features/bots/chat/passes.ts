import type { CHAT_ROUTES } from '../../../core/api/routes';
import type { ChatSession } from '../../../core/api/types';
import { WizmoniApiError, WizmoniError, isApiError } from '../../../core/errors';
import type { Fetch, Transport } from '../../../core/http';
import type { Store } from './surroundings';
import { readJson } from './surroundings';

export type ChatApi = Transport<typeof CHAT_ROUTES>;

/** What your server answers with: the session it opened with the secret key. */
export interface SessionAnswer {
  token: string;
  expiresAt?: string;
}

/** Asks your server who is signed in. null when nobody is. */
export type AskSession = () => SessionAnswer | null | Promise<SessionAnswer | null>;

export interface Pass {
  token: string;
  expiresAt: number;
  signedIn: boolean;
  name: string;
}

export interface PassOptions {
  api: ChatApi;
  bot: string;
  ask: AskSession | null;
  /** The name a visitor starts with, when your page knows it. */
  name?: string;
  store: Store;
}

const SOON_MS = 60_000;
const RENEW_MS = 7 * 86_400_000;
const REFUSED = ['session_missing', 'session_invalid', 'session_expired'] as const;

const bearer = (pass: Pass) => ({ authorization: `Bearer ${pass.token}` });

/** Keeps the token of the chat: from your server for people you have signed in, or the visitor's own, kept in the browser. */
export class Passes {
  /** Whether somebody nobody signed in may chat. The config of the bot tells. */
  visitors = true;
  store: Store;
  private pass: Pass | null = null;
  private nobody = false;
  private asked: Promise<Pass | null> | null = null;
  private opened: Promise<Pass> | null = null;
  private era = 0;

  constructor(private readonly options: PassOptions) {
    this.store = options.store;
  }

  get current(): Pass | null {
    return this.pass;
  }

  /** The pass to use now. A visitor gets one only with `open`, so nothing is made or kept before the first message. */
  async get({ open }: { open: boolean }): Promise<Pass | null> {
    if (this.pass && this.pass.expiresAt - Date.now() > SOON_MS) return this.pass;
    if (this.options.ask && !this.nobody) {
      const signed = await (this.asked ??= this.fromServer(this.options.ask).finally(() => (this.asked = null)));
      if (signed) return signed;
    }
    if (!this.visitors) return null;
    const known = this.kept();
    if (known) {
      this.pass = known;
      if (known.expiresAt - Date.now() < RENEW_MS) void this.renew(known);
      return known;
    }
    return open ? (this.opened ??= this.open().finally(() => (this.opened = null))) : null;
  }

  /** Does something with a pass, and once more with a new one when the API no longer takes it. */
  async use<T>(work: (pass: Pass, headers: Record<string, string>) => Promise<T>, { open = false }: { open?: boolean } = {}): Promise<T | null> {
    for (let tried = 0; ; tried += 1) {
      const pass = await this.get({ open });
      if (!pass) return null;
      try {
        return await work(pass, bearer(pass));
      } catch (error) {
        if (tried > 0 || !isApiError(error, ...REFUSED)) throw error;
        this.drop(pass);
      }
    }
  }

  /** The same for an answer that arrives piece by piece. */
  async *stream<T>(work: (headers: Record<string, string>) => AsyncIterable<T>): AsyncGenerator<T, void, undefined> {
    for (let tried = 0; ; tried += 1) {
      const pass = await this.get({ open: false });
      if (!pass) throw new WizmoniApiError({ status: 401, type: 'authentication', code: 'session_missing', message: 'There is no chat session.' });
      try {
        yield* work(bearer(pass));
        return;
      } catch (error) {
        if (tried > 0 || !isApiError(error, ...REFUSED)) throw error;
        this.drop(pass);
      }
    }
  }

  /** The pass is no good any more. Another tab may have a newer one, which is left alone. */
  drop(pass: Pass): void {
    if (this.pass?.token === pass.token) this.pass = null;
    if (!pass.signedIn && this.kept()?.token === pass.token) this.store.remove(this.key);
  }

  /** Forgets who is chatting; the next request asks again. */
  forget({ visitor }: { visitor: boolean }): void {
    this.era += 1;
    this.pass = null;
    this.nobody = false;
    this.asked = null;
    this.opened = null;
    if (visitor) this.store.remove(this.key);
  }

  private get key(): string {
    return `wizmoni:${this.options.bot}:visitor`;
  }

  private kept(): Pass | null {
    const kept = readJson<Pass>(this.store, this.key);
    if (!kept || typeof kept.token !== 'string' || typeof kept.expiresAt !== 'number' || kept.expiresAt - Date.now() < SOON_MS) return null;
    return { token: kept.token, expiresAt: kept.expiresAt, signedIn: false, name: typeof kept.name === 'string' ? kept.name : '' };
  }

  private keep({ token, expiresAt, signedIn, name }: ChatSession, era: number): Pass {
    const pass: Pass = { token, expiresAt: Date.parse(expiresAt), signedIn, name };
    if (era !== this.era) return pass;
    this.pass = pass;
    this.store.set(this.key, JSON.stringify({ token, expiresAt: pass.expiresAt, name }));
    return pass;
  }

  private async open(): Promise<Pass> {
    const { era } = this;
    const { api, bot, name } = this.options;
    return this.keep(await api.call('chat.start', { params: { botId: bot }, body: name ? { name: name.slice(0, 120) } : {}, again: true }), era);
  }

  private async renew(known: Pass): Promise<void> {
    const { era } = this;
    try {
      this.keep(await this.options.api.call('chat.renew', { headers: bearer(known), maxRetries: 0 }), era);
    } catch {
      return;
    }
  }

  private async fromServer(ask: AskSession): Promise<Pass | null> {
    const { era } = this;
    const answer = await ask();
    if (era !== this.era) return this.pass;
    if (!answer) {
      this.nobody = true;
      return null;
    }
    if (typeof answer.token !== 'string' || !answer.token.startsWith('wzcs_')) throw new WizmoniError('Your server did not answer with a chat session. Send back what sessions.create() gives you, as it is.');
    const until = answer.expiresAt ? Date.parse(answer.expiresAt) : Number.NaN;
    this.pass = { token: answer.token, expiresAt: Number.isNaN(until) ? Number.POSITIVE_INFINITY : until, signedIn: true, name: '' };
    return this.pass;
  }
}

const SIGNED_OUT = new Set([204, 401, 403, 404]);

/** Asks an address of your own site for the session, with the cookies of the person who is signed in there. */
export function sessionFrom(address: string, fetcher: Fetch): AskSession {
  return async () => {
    let response: Response;
    try {
      const url = new URL(address, typeof location === 'undefined' ? undefined : location.href);
      const sameSite = typeof location === 'undefined' || url.origin === location.origin;
      response = await fetcher(url.href, { method: 'POST', headers: { accept: 'application/json' }, credentials: sameSite ? 'same-origin' : 'include', cache: 'no-store' });
    } catch (cause) {
      throw new WizmoniError(`The chat could not ask ${address} for a session.`, { cause });
    }
    if (SIGNED_OUT.has(response.status)) return null;
    if (!response.ok) throw new WizmoniError(`${address} answered ${response.status} instead of a chat session.`);
    try {
      return (await response.json()) as SessionAnswer | null;
    } catch (cause) {
      throw new WizmoniError(`${address} did not answer with JSON. Send back what sessions.create() gives you, as it is.`, { cause });
    }
  };
}
