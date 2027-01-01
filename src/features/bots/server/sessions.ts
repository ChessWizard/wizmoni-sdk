import type { Session, SessionInput } from '../../../core/api/types';
import { WizmoniError, isApiError, isWizmoniError } from '../../../core/errors';
import type { CallOptions } from '../../../core/http';
import type { ServerApi } from './api';
import { sending } from './api';

export type NewSession = Omit<SessionInput, 'publishableKey'> & {
  /** The key your page uses. Left out: the `publishableKey` of the client. */
  publishableKey?: string;
};

/** Chats for people your site has signed in. */
export class Sessions {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
    private readonly publishableKey: string | undefined,
  ) {}

  /** Opens one person's chat. Take the person from your own sign-in, never from what the page sends. */
  async create(input: NewSession & CallOptions): Promise<Session> {
    const { sent, rest } = sending(input);
    const publishableKey = rest.publishableKey ?? this.publishableKey;
    if (!publishableKey) throw new WizmoniError('publishableKey is missing. Pass the key your page uses, here or to new Wizmoni({ publishableKey }).');
    return this.api.call('sessions.create', { params: { botId: this.botId }, body: { ...rest, publishableKey }, again: true, ...sent });
  }

  async revoke(sessionId: string, options: CallOptions = {}): Promise<void> {
    await this.api.call('sessions.revoke', { params: { botId: this.botId, sessionId }, ...options });
  }

  /** Closes every chat of a person, for example when they sign out. Answers how many there were. */
  async revokeUser(userId: string, options: CallOptions = {}): Promise<number> {
    return (await this.api.call('sessions.revokeUser', { params: { botId: this.botId, userId }, ...options })).revoked;
  }

  /**
   * The address your page asks for a session, as one function of a web server that speaks
   * `Request` and `Response`, such as Next.js, Hono, Remix or Bun. Return who is signed in,
   * or null when nobody is. A request that another site made a browser send is refused.
   */
  handler<R extends Request = Request>(who: (request: R) => NewSession | null | Promise<NewSession | null>): (request: R) => Promise<Response> {
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    return async (request) => {
      if (request.headers.get('sec-fetch-site') === 'cross-site') return reply(403, { error: { code: 'other_site', message: 'Only your own site may ask for a session here.' } });
      const person = await who(request);
      if (!person) return reply(401, { error: { code: 'signed_out', message: 'Nobody is signed in.' } });
      try {
        return reply(200, await this.create({ ...person, signal: request.signal }));
      } catch (error) {
        if (!isWizmoniError(error)) throw error;
        console.error(`[wizmoni] ${error.message}`);
        return reply(502, { error: { code: isApiError(error) ? error.code : 'unavailable', message: 'The chat could not be opened.' } });
      }
    };
  }
}
