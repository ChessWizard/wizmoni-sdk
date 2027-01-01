import type { Session } from '../../../core/api/types';
import type { Fetch } from '../../../core/http';
import { addBase, setPage } from '../../../core/lab/pages';
import type { Call, Showing } from '../../../core/lab/protocol';
import type { LabProduct, Room, Scene } from '../../../core/lab/run';
import { SIMULATED } from '../../../core/simulated';
import { VERSION } from '../../../core/version';
import type { Wizmoni, WizmoniOptions } from '../../../client';
import type { DemoOptions } from '../demo/server';
import { DemoServer } from '../demo/server';
import { checks } from './checks';
import { PageView } from './page-view';
import { VIEW_PARTS, openView } from './server-views';
import type { View } from './views';
import type { LabWords } from './words';
import { labWords } from './words';

const PAGES = ['chat', 'own', 'sessions'];

type Client = typeof Wizmoni;

class BotScene implements Scene {
  private demo = new DemoServer();
  private words: LabWords = labWords('en');
  private made = '';
  private part = '';
  private page: PageView | null = null;
  private view: View | null = null;

  constructor(
    private readonly room: Room,
    private readonly client: Client,
  ) {
    addBase();
  }

  show(showing: Showing): void {
    const identity = JSON.stringify([showing.language, showing.subject]);
    if (identity !== this.made) {
      this.made = identity;
      this.words = labWords(showing.language);
      const { language = 'auto', ...subject } = (showing.subject ?? {}) as DemoOptions;
      this.demo = new DemoServer({ ...subject, language: language === 'auto' ? showing.language : language });
      this.leave();
    }
    if (showing.part !== this.part) this.leave();
    this.part = showing.part;
    if (PAGES.includes(showing.part)) {
      this.page ??= new PageView(this.room, this.demo, this.words);
      return this.page.show(showing);
    }
    setPage(showing.page.mode, showing.language);
    if (this.view) return this.view.show(showing);
    this.view = openView(showing.part, this.demo, showing.language);
    if (!this.view) throw new Error(`This version of the SDK has no ${showing.part}.`);
    this.view.show(showing);
    this.view.redraw();
  }

  act(act: string, text?: string): void {
    if (this.view) this.view.act(act);
    else this.page?.act(act, text);
  }

  target(on: Call['on'], fetch: Fetch = this.room.told(this.demo.fetch)): object {
    const client = new this.client({ ...this.demo.server, fetch, maxRetries: 0, [SIMULATED]: true } as WizmoniOptions);
    return on === 'bot' ? client.bot(this.demo.config.bot.id) : client;
  }

  before(call: Call): void {
    this.view?.before(call);
  }

  during(call: Call, item: unknown): void {
    this.view?.during(call, item);
  }

  after(call: Call, value: unknown): void {
    this.view?.after(call, value);
    if (!this.page) return;
    if (call.path === 'sessions.create') {
      const { user } = call.args[0] as { user: { id: string; name?: string } };
      const { token, expiresAt } = value as Session;
      this.page.signIn({ token, expiresAt }, { id: user.id, name: user.name ?? user.id });
    } else if (call.path.startsWith('sessions.revoke')) this.page.signOut();
  }

  private leave(): void {
    this.page?.end();
    this.page = null;
    this.view?.end();
    this.view = null;
  }
}

/** What the simulator can do with bots. The client is given to it, because only the entry of the package may put the two together. */
export const botsLab = (client: Client): LabProduct => ({
  id: 'bots',
  parts: [...PAGES, ...VIEW_PARTS],
  open: (room) => new BotScene(room, client),
  checks: (said) => checks(client, said, VERSION),
});
