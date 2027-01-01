import type { ChatItem, ChatState } from '../../chat/state';
import { h, icon, iconButton, put, putText } from './dom';
import type { Face } from './face';
import type { Scene } from './scene';
import { isFresh } from './scene';

const LONGEST = 140;

/** A message in one line, without its marks. */
export function oneLine(text: string, longest = LONGEST): string {
  const plain = text.replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, '$1').replace(/[*_`#>|~]+/g, '').replace(/\s+/g, ' ').trim();
  return plain.length > longest ? `${plain.slice(0, longest).trimEnd()}…` : plain;
}

/** Where a tab notes that it had its invitation. */
export const invitedMark = (bot: string) => `wizmoni:${bot}:invited`;

/** What is on the page while the chat is closed: the button that opens it, how many answers wait, and an invitation. */
export class Launcher {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  private readonly label = h('span', { class: 'label' });
  private readonly keys = h('kbd', { 'aria-hidden': 'true' });
  private readonly badge = h('span', { class: 'badge', part: 'badge', 'aria-hidden': 'true' });
  private readonly teaser: HTMLElement;
  private readonly teaserText = h('button', { type: 'button', part: 'teaser-text' });
  private readonly dismiss: HTMLButtonElement;
  private invites = false;
  private dismissing: string | null = null;
  private dismissed: string | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly face: Face,
  ) {
    this.button = h('button', { type: 'button', class: 'launcher', part: 'launcher', 'aria-haspopup': 'dialog' }, h('span', { class: 'mark' }, face.element, icon('chat'), icon('close')), this.label, this.keys, this.badge);
    this.dismiss = iconButton('close', '', () => this.quiet());
    this.teaser = h('div', { class: 'teaser', part: 'teaser', hidden: true }, this.teaserText, this.dismiss);
    this.teaserText.addEventListener('click', () => scene.open());
    const opener = h('slot', { name: 'launcher' }, this.button);
    opener.addEventListener('click', () => (scene.isOpen ? scene.close() : scene.open()));
    this.element = h('div', { class: 'dock', part: 'dock' }, this.teaser, h('div', { class: 'opener' }, opener));
  }

  /** Shows the invitation from now on, until the chat was open or somebody closed it. */
  invite(): void {
    this.invites = true;
  }

  update(state: ChatState): void {
    const { words, look, isOpen } = this.scene;
    const isBar = look.layout === 'bar';
    const label = isBar ? look.launcherLabel || words.say('bar') : look.launcherLabel || words.say('launcher');
    putText(this.label, label);
    putText(this.keys, look.shortcut ? (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K') : '');
    put(this.keys, 'hidden', !look.shortcut);
    const count = Math.min(state.unread, 99);
    putText(this.badge, count ? String(count) : '');
    put(this.badge, 'data-shown', count > 0 && !isOpen);
    const name = [isOpen ? words.say('close') : words.say('open'), look.title, count > 0 && words.say('unread', { count })].filter(Boolean).join(', ');
    put(this.button, 'aria-label', name);
    put(this.button, 'aria-expanded', String(isOpen));
    put(this.button, 'title', look.draggable && look.dragPart !== 'window' && !isOpen ? words.say('move') : null);
    put(this.button, 'data-free', look.avatarShape === 'free' && look.launcher !== 'icon' && !isBar && !isOpen && this.face.hasPicture);
    put(this.dismiss, 'aria-label', words.say('close'));
    const waiting = isOpen || !state.unread ? undefined : [...state.items].reverse().find((item) => item.role !== 'user' && item.role !== 'event');
    if (isOpen || !isFresh(state.items)) this.invites = false;
    this.say(waiting, this.invites ? look.teaser : '');
  }

  private say(waiting: ChatItem | undefined, invitation: string): void {
    const text = waiting ? oneLine(waiting.text) : invitation;
    const shown = Boolean(text) && (!waiting || this.dismissed !== waiting.key);
    put(this.teaser, 'data-kind', waiting ? 'message' : 'invitation');
    put(this.teaser, 'hidden', !shown);
    this.dismissing = waiting?.key ?? null;
    if (!shown || this.teaserText.dataset.text === text) return;
    this.teaserText.dataset.text = text;
    this.teaserText.replaceChildren(...(waiting?.author ? [h('b', {}, waiting.author)] : []), h('span', {}, text));
  }

  private quiet(): void {
    this.invites = false;
    this.dismissed = this.dismissing;
    this.scene.refresh();
  }
}
