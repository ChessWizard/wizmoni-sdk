import type { Notice, NoticeInput, NoticeUpdate } from '../../../core/api/types';
import type { CallOptions, OnceOptions } from '../../../core/http';
import type { ServerApi } from './api';

/** Notices the bot posts in Slack. */
export class Slack {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
  ) {}

  /** Posts a notice. With `replyTo` it goes into the thread of an earlier one. */
  notify(notice: string | NoticeInput, options: OnceOptions = {}): Promise<Notice> {
    return this.api.call('slack.post', { params: { botId: this.botId }, body: typeof notice === 'string' ? { text: notice } : notice, ...options });
  }

  /** Changes a notice in its place, for example from "started" to "finished". */
  update(noticeId: string, notice: NoticeUpdate, options: CallOptions = {}): Promise<Notice> {
    return this.api.call('slack.update', { params: { botId: this.botId, noticeId }, body: notice, ...options });
  }
}
