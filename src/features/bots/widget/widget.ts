import type { ChatConfig, ChatConversation } from '../../../core/api/types';
import { VERSION } from '../../../core/version';
import type { ChatClient } from '../chat/client';
import type { ChatItem, ChatProblem, ChatState } from '../chat/state';
import { isPageVisible, pageLanguage, readJson, storeOf } from '../chat/surroundings';
import { chime, onSelection, onShortcut, onTrigger } from './extras';
import type { ChatLook, FullLook } from './look';
import { fullLook, isEmbedded, layoutOf } from './look';
import { isDark, onPageChange } from './page-mode';
import type { ChatMove, ChatPart } from './placement';
import { Placement } from './placement';
import { readPlace } from './room';
import { dress } from './sheets';
import { EMBEDDED, STYLES } from './styles';
import type { Words } from './texts';
import { wordsOf } from './texts';
import { pageRule, variables } from './theme/tokens';
import { OnceInTab, fitsDevice, fitsPage, onAddressChange, onDeviceChange } from './where';
import { Composer } from './view/composer';
import { focused, h, mayFocus, nextFrame, put } from './view/dom';
import { Face, Moods } from './view/face';
import { Shelf } from './view/files';
import { History } from './view/history';
import { Launcher, invitedMark, oneLine } from './view/launcher';
import { Panel } from './view/panel';
import type { Scene } from './view/scene';
import { Thread } from './view/thread';

export interface WidgetSettings extends ChatLook {
  /** Open from the start. Not on phones, where the chat would cover the page. */
  open?: boolean;
  /** The nonce of your Content-Security-Policy, only needed for Safari before 16.4. */
  nonce?: string;
  locale?: string;
}

export interface ChatElementEvents {
  /** The chat is on the page. */
  ready: ChatConfig;
  open: null;
  close: null;
  /** The bot or your team wrote something new. */
  message: ChatItem;
  /** A conversation began, went to your team, came back or ended. */
  conversation: ChatConversation;
  /** The button or the window of the chat went to another place. */
  move: ChatMove;
  /** Something did not work. */
  problem: ChatProblem;
}

interface KeptLook {
  version: string;
  config: ChatConfig;
}

const onThisPage = new Set<Widget>();

/** A picture as CSS writes it. The address is a whole one, so nothing in it can end the text early. */
function cssPicture(address: string): string {
  try {
    return address && `url(${JSON.stringify(new URL(address, document.baseURI).href)})`;
  } catch {
    return '';
  }
}

/** The chat as people see it, inside the shadow tree of its element. */
export class Widget implements Scene {
  readonly shelf: Shelf;
  look: FullLook;
  words: Words;
  isOpen = false;
  /** There is something to see: the bot's settings are known, or nobody has to wait for them. */
  hasAppeared = false;
  private readonly frame = h('div', { class: 'root', part: 'root', hidden: true, 'data-still': '' });
  private readonly live = h('div', { class: 'live', role: 'status', 'aria-live': 'polite' });
  private readonly moods: Moods;
  private readonly launcher: Launcher;
  private readonly thread: Thread;
  private readonly composer: Composer;
  private readonly panel: Panel;
  private readonly placement: Placement;
  private readonly tab = storeOf('sessionStorage');
  private drawnFrom: unknown[] = [];
  private lookKey = '';
  private placedAs = '';
  private pending: (() => void) | null = null;
  private extras: (() => void)[] = [];
  private comesFrom: HTMLElement | null = null;
  private isInside = false;
  /** The chat belongs on this page and this device. */
  private isHere = true;
  private readonly invitation: OnceInTab;
  private readonly opening: OnceInTab;

  constructor(
    readonly host: HTMLElement,
    readonly root: ShadowRoot,
    readonly client: ChatClient,
    private settings: WidgetSettings,
  ) {
    const { config } = client.getState();
    this.shelf = new Shelf(client);
    this.look = fullLook(config, settings, false, root);
    this.words = wordsOf({ locale: settings.locale, bot: config?.language, texts: settings.texts });
    this.moods = new Moods(() => this.refresh());
    const face = (isOnButton?: boolean) => this.moods.add(new Face(isOnButton));
    this.launcher = new Launcher(this, face(true));
    this.thread = new Thread(this, face(), face());
    this.composer = new Composer(this, (letters) => this.moods.typing(letters));
    const history = new History(this, () => this.panel.showHistory(false));
    this.panel = new Panel(this, { face: face(), waiting: face(), thread: this.thread, composer: this.composer, history });
    const backdrop = h('div', { class: 'backdrop', part: 'backdrop', onclick: () => this.close() });
    const gauge = h('div', { class: 'gauge', 'aria-hidden': 'true' });
    this.frame.append(backdrop, this.panel.element, this.launcher.element, gauge, this.live);
    const { element: dock } = this.launcher;
    this.placement = new Placement({ root: this.frame, dock, opener: dock.querySelector('.opener') as HTMLElement, panel: this.panel.element, header: this.panel.header, grip: this.panel.grip, gauge }, this.key('spot'), () => this.look, (move) => this.tell('move', move));
    this.invitation = new OnceInTab(this.tab, invitedMark(client.options.bot), () => {
      this.launcher.invite();
      this.refresh();
    });
    this.opening = new OnceInTab(this.tab, this.key('opened'), () => this.openByItself());
    root.replaceChildren(this.frame);
  }

  /** Brings the chat to life; the function it gives back puts it to rest again. */
  start(): () => void {
    const { client } = this;
    onThisPage.add(this);
    const isMine = (bot: string) => (bot ? bot === client.options.bot : [...onThisPage][0] === this);
    const stops = [
      client.subscribe(() => this.refresh()),
      client.on('message', (item) => this.arrived(item)),
      client.on('conversation', (conversation) => this.tell('conversation', conversation)),
      client.on('problem', (problem) => {
        console.warn(`[wizmoni] ${problem.message} (${problem.code})`);
        this.tell('problem', problem);
      }),
      client.connect(),
      this.moods.start(),
      this.placement.start(),
      onPageChange(() => this.refresh()),
      onTrigger(isMine, { open: () => this.open(), close: () => this.close(), ask: (text) => this.ask(text) }),
    ];
    if (this.hasAppeared) this.draw();
    else void this.begin();
    return () => {
      onThisPage.delete(this);
      stops.forEach((stop) => stop());
      this.extras.splice(0).forEach((stop) => stop());
      this.lookKey = '';
      this.drawnFrom = [];
      this.pending?.();
      this.pending = null;
      this.thread.end();
      this.invitation.stop();
      this.opening.stop();
    };
  }

  update(settings: WidgetSettings): void {
    this.settings = settings;
    this.refresh();
  }

  end(): void {
    this.shelf.clear();
    this.root.replaceChildren();
  }

  open(): void {
    if (this.isOpen) return mayFocus() ? this.panel.focus() : undefined;
    if (this.look.openAfterMs) this.opening.settle();
    this.isOpen = true;
    if (!this.hasAppeared) return;
    const active = focused(document);
    this.comesFrom = active instanceof HTMLElement && active !== document.body ? active : null;
    this.show();
    this.tell('open', null);
  }

  close(): void {
    if (!this.isOpen || (this.hasAppeared && this.isInside)) return;
    this.isOpen = false;
    if (!this.hasAppeared) return;
    const wasInside = this.panel.element.contains(focused(this.root));
    this.client.setVisible(false);
    this.draw();
    if (wasInside && mayFocus()) (this.comesFrom?.isConnected && !this.panel.element.contains(this.comesFrom) ? this.comesFrom : this.launcher.button).focus({ preventScroll: true });
    this.tell('close', null);
  }

  get isMoved(): boolean {
    return this.placement.isMoved;
  }

  putBack(): void {
    this.placement.putBack();
  }

  /** Puts the button or the window somewhere, such as `72% 40%`. Null puts it back to where it belongs. */
  moveTo(position: string | null, part: ChatPart): void {
    const spot = position ? readPlace(position) : null;
    if (position && !spot) console.warn(`[wizmoni] "${position}" is no position. Write it like "85% 40%": from the left and from the top.`);
    else this.placement.moveTo(part, spot);
  }

  ask(text: string, files: readonly File[] = []): void {
    if (!this.isOpen) this.open();
    void this.client.send(text, { files });
  }

  announce(text: string): void {
    this.live.textContent = '';
    setTimeout(() => {
      this.live.textContent = text;
    }, 60);
  }

  refresh(): void {
    this.pending ??= nextFrame(() => {
      this.pending = null;
      this.draw();
    });
  }

  private key(name: string): string {
    return `wizmoni:${this.client.options.bot}:${name}`;
  }

  private tell<T extends keyof ChatElementEvents>(type: T, detail: ChatElementEvents[T]): void {
    this.host.dispatchEvent(new CustomEvent(`wizmoni:${type}`, { bubbles: true, composed: true, detail }));
  }

  private async begin(): Promise<void> {
    const { client } = this;
    const kept = readJson<KeptLook>(this.tab, this.key('look'));
    if (kept?.version === VERSION && kept.config?.bot) {
      client.prime(kept.config);
      this.appear();
    } else if (isEmbedded(layoutOf(null, this.settings))) this.appear();
    try {
      const config = await client.config();
      this.tab.set(this.key('look'), JSON.stringify({ version: VERSION, config }));
      this.appear();
      this.tell('ready', config);
      if (this.isOpen) await client.load();
      else await client.catchUp();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`[wizmoni] The chat cannot be shown: ${reason} See https://github.com/ChessWizard/wizmoni-sdk/blob/main/docs/en/bots/02-web-chat.md`);
      if (isEmbedded(this.look.layout)) await client.load();
      else if (!client.getState().config) this.frame.hidden = true;
    }
  }

  /** The first time there is something to show. Nothing moves until it has been seen once, or it would all fade from plain to styled. */
  private appear(): void {
    if (this.hasAppeared) return;
    this.hasAppeared = true;
    this.isInside = isEmbedded(layoutOf(this.client.getState().config, this.settings));
    this.isOpen ||= this.isInside || this.opensItself;
    this.frame.hidden = false;
    this.draw();
    if (this.isInside) this.client.setVisible(true);
    else if (this.isOpen) this.show();
    if (this.look.layout === 'page') this.focusUnlessTouch();
    nextFrame(() => nextFrame(() => put(this.frame, 'data-still', false)));
  }

  private get opensItself(): boolean {
    return Boolean(this.settings.open && !this.placement.isPhone);
  }

  /** The layout can change while the chat is there. Inside the page it is always open; back in its corner it begins as it would on a new page. */
  private settle(): void {
    const isInside = isEmbedded(this.look.layout);
    if (isInside === this.isInside) return;
    this.isInside = isInside;
    this.isOpen = isInside || this.opensItself;
    this.client.setVisible(this.isOpen);
    if (this.isOpen) void this.client.load();
  }

  private show(takesFocus = true): void {
    this.client.setVisible(this.isHere);
    void this.client.load();
    this.draw();
    this.thread.jump();
    if (takesFocus) this.focusUnlessTouch();
  }

  /** Nobody asked for it, so whoever is writing in the page keeps the keyboard. */
  private openByItself(): void {
    if (this.isOpen || !this.hasAppeared) return;
    this.isOpen = true;
    this.show(false);
    this.tell('open', null);
  }

  /** On a touch screen the keyboard would cover half of the chat before anything was read. */
  private focusUnlessTouch(): void {
    if (!mayFocus()) return;
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) this.panel.element.focus({ preventScroll: true });
    else this.panel.focus();
  }

  /** One invitation comes in a tab, also when the page gives it later. Whoever has the chat open needs none. */
  private planAhead(): void {
    const { teaser, teaserAfterMs, openAfterMs } = this.look;
    const isWaiting = !this.isInside && this.isHere;
    this.invitation.plan(teaser && isWaiting ? teaserAfterMs : null, !this.isOpen);
    this.opening.plan(openAfterMs > 0 && isWaiting && !this.placement.isPhone ? openAfterMs : null, !this.isOpen);
  }

  /** Some pages and devices do without the chat. */
  private checkPlace(): void {
    const { devices, pages } = this.look;
    const isHere = fitsDevice(devices, this.placement.isPhone) && fitsPage(pages, location);
    put(this.frame, 'hidden', !isHere);
    if (isHere === this.isHere) return;
    this.isHere = isHere;
    this.client.setVisible(isHere && this.isOpen);
  }

  private arrived(item: ChatItem): void {
    this.announce(this.words.say('said', { name: item.author || this.look.title, text: oneLine(item.text, 1_000) }));
    if (this.look.sound && !(this.isOpen && isPageVisible())) chime();
    this.tell('message', item);
  }

  private draw(): void {
    if (!this.hasAppeared) return;
    const state = this.client.getState();
    this.readLook(state);
    this.settle();
    this.checkPlace();
    this.planAhead();
    const { look, frame, isOpen } = this;
    const covers = !this.isInside && (this.placement.isPhone || look.layout === 'popup');
    put(frame, 'data-open', isOpen);
    put(frame, 'data-large', this.panel.isLarge);
    put(this.panel.element, 'inert', !isOpen);
    put(this.panel.element, 'aria-modal', covers ? 'true' : null);
    this.moods.update(state);
    this.launcher.update(state);
    this.panel.update(state);
    const placed = [this.lookKey, isOpen, this.panel.isLarge, this.isHere].join();
    if (placed === this.placedAs) return;
    this.placedAs = placed;
    this.placement.update();
  }

  private readLook({ config }: ChatState): void {
    const { settings, host, root, frame } = this;
    const dark = isDark(settings.mode ?? config?.appearance.mode ?? 'auto', layoutOf(config, settings));
    const from = [config, settings, dark, settings.locale ? '' : pageLanguage()];
    if (from.every((value, index) => value === this.drawnFrom[index]) && this.drawnFrom.length) return;
    this.drawnFrom = from;
    const look = fullLook(config, settings, dark, root);
    const words = wordsOf({ locale: settings.locale, bot: config?.language, texts: settings.texts });
    const key = JSON.stringify([look, words.locale, settings.texts]);
    this.look.renderMessage = look.renderMessage;
    if (key === this.lookKey) return;
    this.look = look;
    this.words = words;
    this.lookKey = key;
    dress(root, [STYLES, pageRule(look.theme), isEmbedded(look.layout) ? EMBEDDED : '', look.layout === 'page' ? ':host{height:100dvh}' : '', look.css], settings.nonce);
    this.linkStylesheet(look.stylesheet);
    for (const [name, value] of variables(look.theme)) frame.style.setProperty(name, value);
    for (const [name, value] of Object.entries({ layout: look.layout, preset: look.preset, launcher: look.launcher, corner: look.corner, motion: look.launcherMotion, fit: look.avatarFit, shape: look.avatarShape, opening: look.opening, hide: look.hide.join(' ') || null })) put(frame, `data-${name}`, value);
    put(frame, 'data-dark', look.dark);
    put(frame, 'data-own', look.hasOwnAccent);
    put(frame, 'data-draggable', look.draggable && look.dragPart);
    put(frame, 'data-pictured', Boolean(look.backgroundUrl));
    frame.style.setProperty('--picture', cssPicture(look.backgroundUrl));
    put(frame, 'data-embedded', isEmbedded(look.layout));
    put(frame, 'dir', words.direction);
    put(frame, 'lang', words.locale);
    this.moods.wear(look);
    this.extras.splice(0).forEach((stop) => stop());
    if (look.pages.length) this.extras.push(onAddressChange(() => this.refresh()));
    if (look.devices !== 'all') this.extras.push(onDeviceChange(() => this.refresh()));
    if (look.shortcut && !isEmbedded(look.layout)) this.extras.push(onShortcut(() => (this.isOpen ? this.close() : this.open())));
    if (look.selection) {
      const about = (text: string) => {
        this.open();
        this.composer.about(text);
      };
      this.extras.push(onSelection({ into: frame, host, label: () => this.words.say('askSelection'), handler: about }));
    }
  }

  private linkStylesheet(address: string): void {
    const known = this.root.querySelector('link');
    if ((known?.getAttribute('href') ?? '') === address) return;
    known?.remove();
    if (address) this.root.prepend(h('link', { rel: 'stylesheet', href: address }));
  }
}
