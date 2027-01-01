import type { ContactDeleted } from '../../../core/api/types';
import type { CallOptions } from '../../../core/http';
import type { ServerApi } from './api';

export interface ContactDeletion {
  /** Delete the tickets opened from their conversations as well. The key then needs `tickets:write` too. */
  tickets?: boolean;
}

/** The people a bot talks to: a phone number on WhatsApp, the id of your own user on the web. */
export class Contacts {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
  ) {}

  /** Deletes everything the bot knows about a person for good, also the copies in a database of your own. */
  delete(contactId: string, { tickets, ...options }: ContactDeletion & CallOptions = {}): Promise<ContactDeleted> {
    return this.api.call('contacts.delete', { params: { botId: this.botId, contactId }, query: { tickets: tickets ? 'true' : undefined }, ...options });
  }
}
