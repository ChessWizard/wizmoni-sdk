import { el } from '../../../core/lab/pages';
import type { DemoServer } from '../demo/server';
import { PhoneView } from './phone';
import type { Around, View } from './views';
import { AskView, EventsView, InboxView, MeetView, SlackView } from './views';
import { labWords } from './words';

const VIEWS: Record<string, new (around: Around) => View> = { ask: AskView, whatsapp: PhoneView, slack: SlackView, meet: MeetView, conversations: InboxView, events: EventsView };

/** The parts whose calls are seen at the other end: a phone, a channel, a call. */
export const VIEW_PARTS = Object.keys(VIEWS);

/** Shows what the calls of a part do to a made-up server, the way the people see it who are at the other end. */
export function openView(part: string, demo: DemoServer, language: string): View | null {
  const Kind = VIEWS[part];
  if (!Kind) return null;
  const root = el('div', { class: 'lab-view' });
  document.body.append(root);
  const { desk } = demo;
  return new Kind({ root, desk, talks: () => desk.talks.where(), words: labWords(language), language, bot: demo.config.bot.name });
}
