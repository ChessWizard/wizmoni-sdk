import { WizmoniError } from '../../../core/errors';
import { ChatClient } from '../chat/client';
import type { ChatPart } from './placement';
import type { ChatSettings } from './settings';
import { OBSERVED, readAttributes, together } from './settings';
import type { ChatElementEvents } from './widget';
import { Widget } from './widget';

export const TAG = 'wizmoni-chat';
const PATIENCE_MS = 2_000;

/** There is no HTMLElement on a server; there the class is only there to be imported. */
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

/** `<wizmoni-chat>`. Its attributes and `configure()` take the same settings; attributes win. */
export class WizmoniChatElement extends Base {
  static readonly observedAttributes = OBSERVED;
  private given: Partial<ChatSettings> = {};
  private widget: Widget | null = null;
  private made: readonly unknown[] = [];
  private stop: (() => void) | null = null;
  private isDue = false;
  private wantsOpen = false;
  private reminder: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  /** What was set with `configure()`. Setting it replaces all of that. */
  get options(): Partial<ChatSettings> {
    return this.given;
  }

  set options(options: Partial<ChatSettings>) {
    this.given = options;
    this.settle();
  }

  /** The chat behind the window: its state, and everything it can do. Null until `apiUrl`, `bot` and `publishableKey` are known. */
  get client(): ChatClient | null {
    return this.widget?.client ?? null;
  }

  get isOpen(): boolean {
    return this.widget?.isOpen ?? this.wantsOpen;
  }

  /** Changes settings at any time; what you leave out stays as it is. */
  configure(options: Partial<ChatSettings>): this {
    this.options = { ...this.given, ...options };
    return this;
  }

  /** Opens the chat. Vue, Svelte and React write `<wizmoni-chat open>` into the property of the same name, so it also takes a yes or no. */
  get open(): () => void {
    return this.show;
  }

  set open(wanted: unknown) {
    if (wanted === false || wanted === null || wanted === undefined) this.close();
    else if (this.widget?.hasAppeared) this.show();
    else this.configure({ open: true });
  }

  close(): void {
    this.wantsOpen = false;
    this.widget?.close();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** Opens the chat and sends a message for the person. */
  ask(text: string, { files = [] }: { files?: readonly File[] } = {}): void {
    if (!this.widget) throw new WizmoniError('Give the chat apiUrl, bot and publishableKey before asking something.');
    this.widget.ask(text, files);
  }

  /** Moves the closed chat, or its window, to a place from the left and from the top of the page, such as `72% 40%`. Null puts it back to where it belongs. */
  moveTo(position: string | null, part: ChatPart = 'button'): void {
    this.widget?.moveTo(position, part);
  }

  /** Listens to the chat; the function it gives back stops that. The same events reach the page as `wizmoni:message` and so on. */
  on<T extends keyof ChatElementEvents>(type: T, handler: (detail: ChatElementEvents[T]) => void): () => void {
    const listener = (event: Event) => {
      if (event.target === this) handler((event as CustomEvent<ChatElementEvents[T]>).detail);
    };
    this.addEventListener(`wizmoni:${type}`, listener);
    return () => this.removeEventListener(`wizmoni:${type}`, listener);
  }

  private readonly show = (): void => {
    this.wantsOpen = true;
    this.widget?.open();
  };

  /** Takes the chat off the page for good. Conversations stay where they are. */
  destroy(): void {
    this.remove();
    this.rest();
    this.widget?.end();
    this.widget = null;
    this.made = [];
  }

  connectedCallback(): void {
    this.takeOver('options');
    this.takeOver('open');
    this.settle();
  }

  disconnectedCallback(): void {
    queueMicrotask(() => {
      if (!this.isConnected) this.rest();
    });
  }

  attributeChangedCallback(): void {
    if (this.isDue || !this.isConnected) return;
    this.isDue = true;
    queueMicrotask(() => {
      this.isDue = false;
      this.settle();
    });
  }

  /** What the page wrote into the element before its class was there hides the accessor of the same name. */
  private takeOver(name: 'options' | 'open'): void {
    const early = Object.getOwnPropertyDescriptor(this, name);
    if (!early || !Reflect.deleteProperty(this, name)) return;
    Reflect.set(this, name, early.value);
  }

  private rest(): void {
    this.stop?.();
    this.stop = null;
    clearTimeout(this.reminder);
  }

  private settle(): void {
    const settings = together(this.given, readAttributes(this));
    if (!settings.client && !(settings.apiUrl && settings.bot && settings.publishableKey)) return this.remindLater();
    clearTimeout(this.reminder);
    const { client, apiUrl, bot, publishableKey, sessionUrl, name, locale, page, remember, resumeHours, getSession, fetch } = settings;
    const identity = client ? [client] : [apiUrl, bot, publishableKey, sessionUrl, name, locale, page, remember, resumeHours, Boolean(getSession), Boolean(fetch)];
    if (!this.widget || identity.length !== this.made.length || identity.some((value, index) => value !== this.made[index])) {
      const next = client ?? new ChatClient({ ...(settings as ChatSettings), getSession: getSession && ((...asked) => (this.given.getSession ?? getSession)(...asked)), fetch: fetch && ((...asked) => (this.given.fetch ?? fetch)(...asked)) });
      this.stop?.();
      this.stop = null;
      this.widget?.end();
      this.widget = new Widget(this, this.shadowRoot as ShadowRoot, next, settings);
      this.made = identity;
      if (this.wantsOpen) this.widget.open();
    } else this.widget.update(settings);
    if (this.isConnected) this.stop ??= this.widget.start();
  }

  private remindLater(): void {
    clearTimeout(this.reminder);
    if (this.isConnected) this.reminder = setTimeout(() => console.warn(`[wizmoni] <${TAG}> needs api-url, bot and publishable-key before it can show a chat.`), PATIENCE_MS);
  }
}

/** Makes `<wizmoni-chat>` known to the page. Once is enough; more often does no harm. */
export function defineChat(): typeof WizmoniChatElement {
  const known = customElements.get(TAG) as typeof WizmoniChatElement | undefined;
  if (known) return known;
  customElements.define(TAG, WizmoniChatElement);
  return WizmoniChatElement;
}

declare global {
  interface HTMLElementTagNameMap {
    'wizmoni-chat': WizmoniChatElement;
  }
  interface HTMLElementEventMap {
    'wizmoni:ready': CustomEvent<ChatElementEvents['ready']>;
    'wizmoni:open': CustomEvent<ChatElementEvents['open']>;
    'wizmoni:close': CustomEvent<ChatElementEvents['close']>;
    'wizmoni:message': CustomEvent<ChatElementEvents['message']>;
    'wizmoni:conversation': CustomEvent<ChatElementEvents['conversation']>;
    'wizmoni:move': CustomEvent<ChatElementEvents['move']>;
    'wizmoni:problem': CustomEvent<ChatElementEvents['problem']>;
  }
}
