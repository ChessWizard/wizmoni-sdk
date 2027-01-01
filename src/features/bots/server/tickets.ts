import type { ApiRoutes, Ticket, TicketCommentInput, TicketEntry, TicketInput, TicketUpdate } from '../../../core/api/types';
import type { CallOptions, OnceOptions } from '../../../core/http';
import { Listing } from '../../../core/listing';
import type { ServerApi } from './api';
import { sending } from './api';
import type { MessageQuery } from './conversations';

export type TicketQuery = Omit<ApiRoutes['tickets.list']['query'], 'cursor'>;

/** Tickets the bot opens in Slack, where the team takes, answers and resolves them. */
export class Tickets {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
  ) {}

  create(ticket: TicketInput, options: OnceOptions = {}): Promise<Ticket> {
    return this.api.call('tickets.create', { params: { botId: this.botId }, body: ticket, ...options });
  }

  list(query: TicketQuery & CallOptions = {}): Listing<Ticket> {
    const { sent, rest } = sending(query);
    return new Listing((cursor) => this.api.call('tickets.list', { params: { botId: this.botId }, query: { ...rest, cursor }, ...sent }));
  }

  get(ticketId: string, options: CallOptions = {}): Promise<Ticket> {
    return this.api.call('tickets.get', { params: this.at(ticketId), ...options });
  }

  /** The ticket you opened with this reference of your own, or null. */
  async find(reference: string, options: CallOptions = {}): Promise<Ticket | null> {
    const { items } = await this.list({ reference, limit: 1, ...options });
    return items[0] ?? null;
  }

  update(ticketId: string, changes: TicketUpdate, options: CallOptions = {}): Promise<Ticket> {
    return this.api.call('tickets.update', { params: this.at(ticketId), body: changes, ...options });
  }

  resolve(ticketId: string, options: CallOptions = {}): Promise<Ticket> {
    return this.update(ticketId, { status: 'resolved' }, options);
  }

  reopen(ticketId: string, options: CallOptions = {}): Promise<Ticket> {
    return this.update(ticketId, { status: 'open' }, options);
  }

  /** Writes under the ticket in Slack. */
  comment(ticketId: string, comment: string | TicketCommentInput, options: OnceOptions = {}): Promise<TicketEntry> {
    return this.api.call('tickets.comment', { params: this.at(ticketId), body: typeof comment === 'string' ? { text: comment } : comment, ...options });
  }

  /** Comments and changes of a ticket, from Slack, the console, the chat and your own code. */
  entries(ticketId: string, query: MessageQuery & CallOptions = {}): Listing<TicketEntry> {
    const { sent, rest } = sending(query);
    return new Listing((cursor) => this.api.call('tickets.entries', { params: this.at(ticketId), query: { ...rest, cursor }, ...sent }));
  }

  private at(ticketId: string) {
    return { botId: this.botId, ticketId };
  }
}
