import { SERVER_ROUTES } from './core/api/routes';
import type { Bot, KeyInfo } from './core/api/types';
import { WizmoniError } from './core/errors';
import type { CallOptions, Fetch } from './core/http';
import { Transport } from './core/http';
import { SIMULATED } from './core/simulated';
import { VERSION } from './core/version';
import type { ServerApi } from './features/bots/server/api';
import { refusing } from './features/bots/server/api';
import { BotHandle } from './features/bots/server/bot';
import { Events } from './features/bots/server/events';

export interface WizmoniOptions {
  /** The address of the API, such as https://wizmoni.example.com. Left out: `WIZMONI_API_URL`. */
  apiUrl?: string;
  /** A secret key (wzsk_…). Left out: `WIZMONI_SECRET_KEY`. */
  secretKey?: string;
  /** The key your page uses (wzpk_…), for opening chat sessions. Left out: `WIZMONI_PUBLISHABLE_KEY`. */
  publishableKey?: string;
  /** How long one try may take, in milliseconds. A minute when left out; three for questions. */
  timeoutMs?: number;
  /** How often a request that failed for a passing reason is sent again. Twice when left out. */
  maxRetries?: number;
  /** Your own fetch, for example one that goes through a proxy. */
  fetch?: Fetch;
}

function env(name: string): string | undefined {
  const { process } = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return process?.env?.[name] || undefined;
}

function inPage(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/** The client for your server. Never use it in a page: whoever opens the page could read the secret key. */
export class Wizmoni {
  readonly bots: {
    /** The bots this key reaches. */
    list(options?: CallOptions): Promise<Bot[]>;
    get(botId: string, options?: CallOptions): Promise<Bot>;
  };
  /** What happens to your bots, as it happens. */
  readonly events: Events;
  private readonly api: ServerApi;
  private readonly publishableKey: string | undefined;

  constructor(options: WizmoniOptions = {}) {
    const apiUrl = options.apiUrl ?? env('WIZMONI_API_URL');
    const secretKey = options.secretKey ?? env('WIZMONI_SECRET_KEY');
    this.publishableKey = options.publishableKey ?? env('WIZMONI_PUBLISHABLE_KEY');
    if (inPage() && !(SIMULATED in options)) throw new WizmoniError('new Wizmoni() belongs on a server: in a page, everybody could read the secret key. Use @wizmoni/sdk/chat in the page.');
    if (secretKey && !secretKey.startsWith('wzsk_')) throw new WizmoniError('This is not a secret key. A secret key starts with wzsk_; the console shows it once, when it is made.');
    if (!apiUrl) this.api = refusing('apiUrl is missing. Pass it to new Wizmoni({ apiUrl }) or set WIZMONI_API_URL.');
    else if (!secretKey) this.api = refusing('secretKey is missing. Pass it to new Wizmoni({ secretKey }) or set WIZMONI_SECRET_KEY.');
    else {
      this.api = new Transport(SERVER_ROUTES, {
        apiUrl,
        fetch: options.fetch,
        timeoutMs: options.timeoutMs,
        maxRetries: options.maxRetries,
        headers: { authorization: `Bearer ${secretKey}`, 'user-agent': `wizmoni-sdk-js/${VERSION}` },
      });
    }
    this.events = new Events(this.api);
    this.bots = {
      list: async (call = {}) => (await this.api.call('bots.list', { ...call })).items,
      get: (botId, call) => this.bot(botId).get(call),
    };
  }

  /** One bot. The console shows its id under Channels → Web chat, and `bots.list()` gives it too. */
  bot(botId: string): BotHandle {
    return new BotHandle(this.api, botId, this.publishableKey);
  }

  /** What this key may do, and the version of the server. */
  key(options: CallOptions = {}): Promise<KeyInfo> {
    return this.api.call('key.get', { ...options });
  }
}
