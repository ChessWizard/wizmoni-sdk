import type { ApiRoutes, Meeting, MeetingDetail, MeetingInput } from '../../../core/api/types';
import { WizmoniConnectionError } from '../../../core/errors';
import type { CallOptions, OnceOptions } from '../../../core/http';
import { Listing } from '../../../core/listing';
import { pause } from '../../../core/pause';
import type { ServerApi } from './api';
import { moment, sending } from './api';

export type MeetingQuery = Omit<ApiRoutes['meetings.list']['query'], 'cursor'>;

export type JoinOptions = Omit<MeetingInput, 'url' | 'joinAt'> & {
  /** When the bot joins. Left out: now. */
  joinAt?: string | Date;
} & OnceOptions;

export type ReportOptions = OnceOptions & {
  /** Write the notes again although there are some. */
  again?: boolean;
  /** How long to wait for them, in milliseconds. */
  waitMs?: number;
};

const REPORT_MS = 180_000;
const LOOK_AGAIN_MS = 3_000;

/** Meetings the bot joins, and what it brings back from them. */
export class Meet {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
  ) {}

  /** Sends the bot to a Google Meet call, now or at a time. */
  join(url: string, options: JoinOptions = {}): Promise<Meeting> {
    const { sent, rest } = sending(options);
    const { joinAt, ...details } = rest;
    return this.api.call('meetings.create', { params: { botId: this.botId }, body: { ...details, url, ...(joinAt ? { joinAt: moment(joinAt) } : {}) }, ...sent });
  }

  list(query: MeetingQuery & CallOptions = {}): Listing<Meeting> {
    const { sent, rest } = sending(query);
    return new Listing((cursor) => this.api.call('meetings.list', { params: { botId: this.botId }, query: { ...rest, cursor }, ...sent }));
  }

  /** A meeting with its transcript, notes and action items. */
  get(meetingId: string, options: CallOptions = {}): Promise<MeetingDetail> {
    return this.api.call('meetings.get', { params: this.at(meetingId), ...options });
  }

  /** Leaves the call, or calls off a planned one. */
  leave(meetingId: string, options: CallOptions = {}): Promise<Meeting> {
    return this.api.call('meetings.leave', { params: this.at(meetingId), again: true, ...options });
  }

  /** The meeting with its notes. They are written now when there are none yet, and waited for. */
  async report(meetingId: string, options: ReportOptions = {}): Promise<MeetingDetail> {
    const { sent, rest } = sending(options);
    const { again = false, waitMs = REPORT_MS } = rest;
    const { signal, timeoutMs, maxRetries } = sent;
    const until = Date.now() + waitMs;
    if (!again) {
      const known = await this.get(meetingId, { signal, timeoutMs, maxRetries });
      if (known.meeting.report === 'ready') return known;
      if (known.meeting.report === 'pending') return this.written(meetingId, until, { signal, timeoutMs, maxRetries });
    }
    const detail = await this.api.call('meetings.report', { params: this.at(meetingId), ...sent });
    return detail.meeting.report === 'pending' ? this.written(meetingId, until, { signal, timeoutMs, maxRetries }) : detail;
  }

  /** Ticks an action item, or takes the tick away. */
  async check(meetingId: string, itemId: string, done = true, options: CallOptions = {}): Promise<void> {
    await this.api.call('meetings.item', { params: { ...this.at(meetingId), itemId }, body: { done }, ...options });
  }

  private async written(meetingId: string, until: number, options: CallOptions): Promise<MeetingDetail> {
    for (;;) {
      await pause(LOOK_AGAIN_MS, options.signal);
      const detail = await this.get(meetingId, options);
      if (detail.meeting.report !== 'pending') return detail;
      if (Date.now() >= until) throw new WizmoniConnectionError('The notes are still being written. Ask for them again in a moment.', { timedOut: true });
    }
  }

  private at(meetingId: string) {
    return { botId: this.botId, meetingId };
  }
}
