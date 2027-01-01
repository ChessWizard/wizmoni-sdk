import type { ChatState } from '../../chat/state';
import { isEmbedded } from '../look';
import type { Composer } from './composer';
import type { IconName } from './dom';
import { focused, h, icon, iconButton, put, putText, reducedMotion } from './dom';
import type { Face } from './face';
import type { History } from './history';
import type { Scene } from './scene';
import { isFresh } from './scene';
import type { Thread } from './thread';
import { troubleOf } from './thread';

export interface PanelParts {
  face: Face;
  /** Shown while nobody can write: signed out, or nothing could be loaded. */
  waiting: Face;
  thread: Thread;
  composer: Composer;
  history: History;
}

/** The window of the chat: its header with the menu, the messages, and the place to write in. */
export class Panel {
  readonly element: HTMLElement;
  readonly header: HTMLElement;
  /** The corner that changes the size of the window. */
  readonly grip = h('button', { type: 'button', class: 'grip', part: 'grip', hidden: true });
  isLarge = false;
  private readonly title = h('h2', { part: 'title' });
  private readonly subtitle = h('p', { part: 'subtitle' });
  private readonly menu = h('div', { class: 'menu', part: 'menu', role: 'menu', hidden: true });
  private readonly more: HTMLButtonElement;
  private readonly back: HTMLButtonElement;
  private readonly size: HTMLButtonElement;
  private readonly shut: HTMLButtonElement;
  private readonly gate = h('div', { class: 'gate', part: 'gate', hidden: true });
  private readonly drop = h('div', { class: 'drop', 'aria-hidden': 'true' });
  private readonly privacy = h('a', { class: 'privacy', part: 'privacy', target: '_blank', rel: 'noopener' });
  private hasHistory = false;
  private wasFresh = true;
  private gated = '';

  constructor(
    private readonly scene: Scene,
    private readonly parts: PanelParts,
  ) {
    const { face, thread, composer, history } = parts;
    this.more = iconButton('more', '', () => this.toggleMenu(), { 'aria-haspopup': 'menu', 'aria-expanded': 'false', part: 'menu-button' });
    this.back = iconButton('back', '', () => this.showHistory(false), { class: 'icon-button back' });
    this.size = iconButton('larger', '', () => this.resize(), { class: 'icon-button size', part: 'size-button' });
    this.shut = iconButton('close', '', () => scene.close(), { class: 'icon-button shut', part: 'close-button' });
    this.header = h(
      'header',
      { class: 'header', part: 'header' },
      this.back,
      h('slot', { name: 'header' }, h('span', { class: 'header-face' }, face.element), h('div', { class: 'names' }, this.title, this.subtitle)),
      h('div', { class: 'buttons' }, this.more, this.size, this.shut),
      this.menu,
    );
    composer.element.append(this.privacy);
    this.element = h(
      'section',
      { class: 'panel', part: 'panel', role: 'dialog', tabindex: -1 },
      h('div', { class: 'paint', part: 'paint', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      history.element,
      h('div', { class: 'chat' }, this.header, h('div', { class: 'body' }, thread.element, thread.newest, this.gate, this.drop), composer.element, h('slot', { name: 'footer' })),
      this.grip,
    );
    this.element.addEventListener('keydown', (event) => this.pressed(event));
    this.element.addEventListener('pointerdown', (event) => {
      if (!this.menu.hidden && !event.composedPath().some((target) => target === this.menu || target === this.more)) this.toggleMenu(false);
    });
    this.acceptFiles();
    this.followHero();
  }

  /** The chat covers everything else, so the keyboard stays inside. */
  get isModal(): boolean {
    return this.element.getAttribute('aria-modal') === 'true';
  }

  update(state: ChatState): void {
    const { words, look, isOpen } = this.scene;
    const { config, conversation } = state;
    const embedded = isEmbedded(look.layout);
    const closed = state.phase === 'signed-out' || state.phase === 'failed';
    const fresh = isFresh(state.items) && !closed;
    const from = this.wasFresh && !fresh && isOpen ? this.parts.thread.element.querySelector('.hero .face')?.getBoundingClientRect() : undefined;
    put(this.element, 'role', embedded ? 'region' : 'dialog');
    put(this.element, 'aria-label', look.title || words.say('launcher'));
    put(this.element, 'data-fresh', fresh);
    put(this.element, 'data-own-greeting', this.parts.thread.hasOwnGreeting);
    put(this.element, 'data-phase', state.phase);
    put(this.element, 'data-status', conversation?.status ?? null);
    put(this.element, 'data-history', this.hasHistory);
    put(this.element, 'data-has-history', Boolean(config?.features.history && state.history?.items.length));
    putText(this.title, look.title);
    const withTeam = conversation?.status === 'handoff';
    putText(this.subtitle, withTeam ? words.say('withTeam') : look.subtitle);
    put(this.subtitle, 'hidden', !this.subtitle.textContent);
    this.name(this.more, 'more');
    this.name(this.back, 'back');
    this.name(this.size, this.isLarge ? 'smaller' : 'larger');
    this.name(this.shut, 'close');
    this.name(this.grip, 'resize');
    put(this.shut, 'hidden', embedded);
    put(this.more, 'hidden', closed);
    put(this.size, 'hidden', embedded);
    putText(this.drop, words.say('drop'));
    putText(this.privacy, words.say('privacy'));
    put(this.privacy, 'hidden', !look.privacyUrl);
    if (look.privacyUrl) put(this.privacy, 'href', look.privacyUrl);
    this.showGate(state);
    this.parts.thread.update(state);
    this.parts.composer.update(state);
    this.parts.history.update(state);
    if (from?.width) this.flyFrom(from);
    this.wasFresh = fresh;
  }

  focus(): void {
    if (!this.gate.hidden) (this.gate.querySelector<HTMLElement>('a, button') ?? this.element).focus({ preventScroll: true });
    else this.parts.composer.focus();
  }

  showHistory(shown: boolean): void {
    this.toggleMenu(false);
    this.hasHistory = shown;
    this.scene.refresh();
    if (shown) {
      void this.scene.client.loadHistory();
      this.parts.history.element.querySelector('button')?.focus({ preventScroll: true });
    } else this.parts.composer.focus();
  }

  private name(button: HTMLElement, key: 'more' | 'back' | 'larger' | 'smaller' | 'close' | 'resize'): void {
    const text = this.scene.words.say(key);
    put(button, 'aria-label', text);
    put(button, 'title', text);
  }

  private resize(): void {
    this.isLarge = !this.isLarge;
    this.size.replaceChildren(icon(this.isLarge ? 'smaller' : 'larger'));
    this.scene.refresh();
  }

  /** The large face of the greeting becomes the small one of the header. */
  private flyFrom(from: DOMRect): void {
    const face = this.parts.face.element;
    const to = face.getBoundingClientRect();
    if (!to.width || reducedMotion() || typeof face.animate !== 'function') return;
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    face.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3, 1.2, .4, 1)' });
  }

  private showGate({ phase, problem, config }: ChatState): void {
    const { words, look, client } = this.scene;
    const kind = phase === 'signed-out' ? 'signed-out' : phase === 'failed' ? 'failed' : '';
    put(this.gate, 'hidden', !kind);
    const key = `${kind}${words.locale}${look.signInUrl}${problem?.code ?? ''}${config ? 1 : 0}`;
    if (!kind || this.gated === key) return;
    this.gated = key;
    if (kind === 'signed-out') this.gate.replaceChildren(this.parts.waiting.element, h('h3', {}, words.say('signIn')), h('p', {}, words.say('signInHint')), ...(look.signInUrl ? [h('a', { class: 'main', part: 'sign-in', href: look.signInUrl }, words.say('signInAction'))] : []));
    else this.gate.replaceChildren(this.parts.waiting.element, h('p', {}, problem ? troubleOf(problem, words) : words.say('unreachable')), h('button', { type: 'button', class: 'main', onclick: () => void client.load() }, words.say('retry')));
  }

  private toggleMenu(shown = this.menu.hidden): void {
    if (shown === !this.menu.hidden) return;
    if (shown) this.fillMenu();
    this.menu.hidden = !shown;
    put(this.more, 'aria-expanded', String(shown));
    if (shown) this.menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    else if (this.menu.contains(focused(this.scene.root))) this.more.focus({ preventScroll: true });
  }

  private fillMenu(): void {
    const { words, client } = this.scene;
    const { config, conversation, items } = client.getState();
    const entry = (name: IconName, text: string, act: () => void) =>
      h('button', { type: 'button', role: 'menuitem', tabindex: -1, onclick: () => {
        this.toggleMenu(false);
        act();
      } }, icon(name), h('span', {}, text));
    const isOpenTalk = conversation && conversation.status !== 'closed';
    this.menu.replaceChildren(
      ...(isFresh(items) ? [] : [entry('plus', words.say('startNew'), () => {
        client.startNew();
        this.parts.composer.focus();
      })]),
      ...(config?.features.history ? [entry('history', words.say('history'), () => this.showHistory(true))] : []),
      ...(config?.features.person && isOpenTalk && conversation.status !== 'handoff' ? [entry('person', words.say('person'), () => void client.askForPerson())] : []),
      ...(isOpenTalk ? [entry('finish', words.say('finish'), () => void client.finish())] : []),
      ...(this.scene.isMoved ? [entry('reset', words.say('putBack'), () => this.scene.putBack())] : []),
      ...(this.scene.look.privacyUrl ? [h('a', { role: 'menuitem', tabindex: -1, href: this.scene.look.privacyUrl, target: '_blank', rel: 'noopener' }, icon('file'), h('span', {}, words.say('privacy')))] : []),
    );
    if (!this.menu.children.length) this.menu.append(h('p', {}, words.say('noHistory')));
  }

  private pressed(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (!this.menu.hidden) this.toggleMenu(false);
      else if (this.hasHistory) this.showHistory(false);
      else if (!isEmbedded(this.scene.look.layout)) this.scene.close();
      return;
    }
    if (!this.menu.hidden && ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab'].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Tab') return this.toggleMenu(false);
      const entries = [...this.menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];
      const at = entries.indexOf(focused(this.scene.root) as HTMLElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : (at + (event.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length;
      entries[next]?.focus();
      return;
    }
    if (event.key === 'Tab' && this.isModal) this.keepInside(event);
  }

  private keepInside(event: KeyboardEvent): void {
    const inside = [...this.element.querySelectorAll<HTMLElement>('a[href], button, textarea, [tabindex="0"]')].filter((item) => !item.matches(':disabled, [hidden]') && item.getClientRects().length > 0 && getComputedStyle(item).visibility !== 'hidden');
    const active = focused(this.scene.root);
    const end = event.shiftKey ? inside[0] : inside.at(-1);
    if (active !== end && active !== this.element) return;
    event.preventDefault();
    (event.shiftKey ? inside.at(-1) : inside[0])?.focus();
  }

  /** What is painted behind the greeting reaches as far down as the greeting, and scrolls along with it. */
  private followHero(): void {
    const { hero, element: thread } = this.parts.thread;
    const measure = () => {
      let bottom = hero.offsetHeight;
      if (!bottom) return;
      for (let part: Element | null = hero; part instanceof HTMLElement && part !== this.element; part = part.offsetParent) bottom += part.offsetTop;
      this.element.style.setProperty('--hero', `${bottom}px`);
    };
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure);
      observer.observe(hero);
      observer.observe(this.element);
    }
    thread.addEventListener('scroll', () => this.element.style.setProperty('--scrolled', `${thread.scrollTop}px`), { passive: true });
  }

  private acceptFiles(): void {
    let depth = 0;
    const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') && this.scene.client.getState().config?.features.files;
    const show = (change: number) => {
      depth = Math.max(0, change ? depth + change : 0);
      put(this.element, 'data-dropping', depth > 0);
    };
    this.element.addEventListener('dragenter', (event) => carriesFiles(event) && show(1));
    this.element.addEventListener('dragleave', (event) => carriesFiles(event) && show(-1));
    this.element.addEventListener('dragover', (event) => carriesFiles(event) && event.preventDefault());
    this.element.addEventListener('drop', (event) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      show(0);
      this.parts.composer.add([...(event.dataTransfer?.files ?? [])]);
    });
  }
}
