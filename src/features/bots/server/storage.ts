import type { BotStorage, BotStorageUpdate } from '../../../core/api/types';
import type { CallOptions } from '../../../core/http';
import type { ServerApi } from './api';

/** What stays of the conversations of a bot, for how long and in which database. */
export class StorageSettings {
  constructor(
    private readonly api: ServerApi,
    private readonly botId: string,
  ) {}

  get(options: CallOptions = {}): Promise<BotStorage> {
    return this.api.call('storage.get', { params: { botId: this.botId }, ...options });
  }

  /** Changes what you name and leaves the rest. Keeping less deletes what is no longer kept within minutes. */
  update(change: BotStorageUpdate, options: CallOptions = {}): Promise<BotStorage> {
    return this.api.call('storage.update', { params: { botId: this.botId }, body: change, ...options });
  }
}
