import type { ChatState } from '../../chat/state';
import { h, icon, put, putText } from './dom';
import type { Scene } from './scene';
import { timeOf } from './thread';

/** Earlier conversations of the person. */
export class History {
  readonly element: HTMLElement;
  private readonly list = h('ul');
  private readonly title = h('h2');
  private readonly fresh: HTMLButtonElement;
  private readonly more: HTMLButtonElement;
  private drawn: unknown = null;

  constructor(
    private readonly scene: Scene,
    private readonly chosen: () => void,
  ) {
    this.fresh = h('button', { type: 'button', class: 'fresh', part: 'new-conversation', onclick: () => this.start() }, icon('plus'), h('span'));
    this.more = h('button', { type: 'button', class: 'earlier', onclick: () => void scene.client.loadHistory({ more: true }) });
    this.element = h('aside', { class: 'history', part: 'history' }, this.title, this.fresh, this.list, this.more);
  }

  update({ history, conversation }: ChatState): void {
    const { words, client } = this.scene;
    putText(this.title, words.say('history'));
    putText(this.fresh.lastElementChild as Element, words.say('startNew'));
    putText(this.more, words.say('showMore'));
    put(this.more, 'hidden', !history?.more);
    const key = [history, conversation?.id, words.locale];
    if (JSON.stringify(key) === this.drawn) return;
    this.drawn = JSON.stringify(key);
    const items = history?.items ?? [];
    this.list.replaceChildren(
      ...(items.length
        ? items.map((item) => {
            const here = item.id === conversation?.id;
            return h('li', {}, h('button', { type: 'button', part: 'conversation', 'aria-current': here ? 'true' : null, 'data-status': item.status, onclick: () => void client.openConversation(item.id).then(this.chosen) }, h('span', {}, item.title || words.say('untitled')), h('time', { datetime: item.lastMessageAt }, timeOf(item.lastMessageAt, words.locale))));
          })
        : [h('li', { class: 'none' }, words.say('noHistory'))]),
    );
  }

  private start(): void {
    this.scene.client.startNew();
    this.chosen();
  }
}
