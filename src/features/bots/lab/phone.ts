import type { BotEvent, Message, WhatsAppContent, WhatsAppSent } from '../../../core/api/types';
import { addStyle, el } from '../../../core/lab/pages';
import type { Call, PhoneKind, Showing } from '../../../core/lab/protocol';
import { PHONE_KINDS } from '../../../core/lab/protocol';
import type { Talk } from '../demo/talks';
import css from './phone.css';
import type { Around } from './views';
import { View } from './views';
import { forWhatsApp, written } from './whatsapp-text';

interface Device {
  width: number;
  height: number;
  /** The rim around the screen, and what is above and below it on a phone with a button. */
  rim: number;
  ends: number;
  system: 'ios' | 'android';
  cut: 'island' | 'punch' | 'none';
}

export const DEVICES: Record<Exclude<PhoneKind, 'plain'>, Device> = {
  iphone: { width: 430, height: 932, rim: 11, ends: 22, system: 'ios', cut: 'island' },
  iphoneSmall: { width: 375, height: 667, rim: 11, ends: 104, system: 'ios', cut: 'none' },
  pixel: { width: 412, height: 915, rim: 10, ends: 20, system: 'android', cut: 'punch' },
  galaxy: { width: 360, height: 780, rim: 9, ends: 18, system: 'android', cut: 'punch' },
};

const AROUND = 36;
const NARROW = 420;
/** A phone gives up some of its height before everything on it gets smaller. */
const SHORTEST = 1.72;
const CLOCK_MS = 15_000;
const SHARED_PLACE = '📍 52.3702, 4.8952';
const EXAMPLE = /^https?:\/\/(?:[^/]+\.)?(?:example\.(?:com|org|net)|[^/]+\.example)(?:[/:?#]|$)/i;

const SVG = 'http://www.w3.org/2000/svg';
const SHAPES = {
  bot: 'M12 3v4M8 7h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM9.5 12v1M14.5 12v1M10 16h4M2 12v3M22 12v3',
  back: 'M15 6l-6 6 6 6',
  video: 'M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm12 5 6-4v10l-6-4',
  phone: 'M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  reply: 'M9 17l-5-5 5-5M4 12h10a6 6 0 0 1 6 6v1',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  location: 'M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  document: 'M6 3h8l4 4v14H6zM14 3v4h4',
  image: 'M4 5h16v14H4zM8.5 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM20 15l-5-5L5 19',
  audio: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  template: 'M4 4h16v5H4zM4 13h9v7H4zM17 13h3v7h-3z',
  alert: 'M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
} as const;

function drawn(width: number, height: number, box: string, ...shapes: [tag: string, props: Record<string, string>][]): SVGSVGElement {
  const make = (tag: string, props: Record<string, string>) => {
    const element = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(props)) element.setAttribute(name, value);
    return element;
  };
  const svg = make('svg', { width: String(width), height: String(height), viewBox: box, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  svg.append(...shapes.map(([tag, props]) => make(tag, props)));
  return svg as SVGSVGElement;
}

const icon = (name: keyof typeof SHAPES, size: number) => drawn(size, size, '0 0 24 24', ['path', { d: SHAPES[name] }]);

const filled = { fill: 'currentColor', stroke: 'none' };
const bar = (x: string, y: string, height: string): [string, Record<string, string>] => ['rect', { x, y, width: '3', height, rx: '.8', ...filled }];

const signs = () =>
  el(
    'span',
    { class: 'ph-signs', 'aria-hidden': 'true' },
    drawn(17, 11, '0 0 17 11', bar('0', '7', '4'), bar('4.6', '4.8', '6.2'), bar('9.2', '2.4', '8.6'), bar('13.8', '0', '11')),
    drawn(16, 11, '0 0 16 11', ['path', { d: 'M1.4 4.2a9.6 9.6 0 0 1 13.2 0M3.9 6.7a6 6 0 0 1 8.2 0' }], ['circle', { cx: '8', cy: '9.5', r: '.7', fill: 'currentColor' }]),
    drawn(25, 12, '0 0 25 12', ['rect', { x: '.5', y: '.5', width: '21', height: '11', rx: '3', 'stroke-width': '1', opacity: '.45' }], ['rect', { x: '2', y: '2', width: '16', height: '8', rx: '1.8', ...filled }], ['path', { d: 'M23 4v4c.8-.3 1.4-1.1 1.4-2S23.8 4.3 23 4Z', opacity: '.5', ...filled }]),
  );

const ticks = (isTwice: boolean) =>
  drawn(isTwice ? 15 : 10, 9.6, isTwice ? '0 0 15 9.6' : '0 0 10 9.6', ['path', { d: 'M1 5.2 3.8 8 9.4 1.6', 'stroke-width': '1.5' }], ...(isTwice ? [['path', { d: 'M7.4 7.6 8 8 13.8 1.6', 'stroke-width': '1.5' }] as [string, Record<string, string>]] : []));

/** How large a device is drawn in the room there is: it loses height first, then everything on it gets smaller. */
export function fitted({ width, height, rim, ends }: Device, room: { width: number; height: number }): { zoom: number; height: number } {
  const whole = { width: width + 2 * rim, height: height + ends };
  const zoom = Math.min(1, room.width / whole.width, room.height / Math.min(whole.height, whole.width * SHORTEST));
  return { zoom: Math.floor(zoom * 1000) / 1000, height: Math.round(Math.min(whole.height, room.height / zoom)) };
}

/** The phone of the person the bot writes to, the same one the console shows while a bot is set up. */
export class PhoneView extends View {
  private shown: string | null = null;
  private list: string | null = null;
  private device: PhoneKind = 'iphone';
  private readonly awaited = new Set<string>();
  private readonly seen = new Set<string>();
  private readonly forget: () => void;

  constructor(around: Around) {
    super(around);
    addStyle('lab-phone', css);
    around.root.classList.add('is-phone');
    const resized = () => this.redraw();
    const clock = setInterval(() => {
      const shown = around.root.querySelector('.ph-status b');
      if (shown) shown.textContent = this.time(new Date().toISOString());
    }, CLOCK_MS);
    addEventListener('resize', resized);
    this.forget = () => {
      clearInterval(clock);
      removeEventListener('resize', resized);
    };
    for (const talk of around.talks()) talk.messages.forEach((message) => this.seen.add(message.id));
  }

  override show({ page: { mode, phone } }: Showing): void {
    this.around.root.dataset.chat = phone?.mode ?? mode;
    document.body.toggleAttribute('data-clear', phone !== undefined);
    const device = PHONE_KINDS.find((kind) => kind === phone?.kind) ?? 'iphone';
    if (device === this.device) return;
    this.device = device;
    this.redraw();
  }

  override after(call: Call, value: unknown): void {
    if (call.path === 'whatsapp.send') this.shown = (value as WhatsAppSent).conversationId;
    this.redraw();
  }

  override end(): void {
    this.forget();
    document.body.removeAttribute('data-clear');
    super.end();
  }

  protected override happened(event: BotEvent): void {
    if (event.type === 'message.created') {
      const { id, status } = event.conversation;
      if (event.message.role === 'user' && status === 'open') this.awaited.add(id);
      else if (event.message.role !== 'event') this.awaited.delete(id);
    }
    if (event.type === 'conversation.updated' && event.conversation.status !== 'open') this.awaited.delete(event.conversation.id);
    this.redraw();
  }

  private answer(talk: Talk, text: string): void {
    this.list = null;
    this.around.desk.personWrites(talk.conversation.id, text);
  }

  protected draw(): Node[] {
    const { bot, words, talks } = this.around;
    const own = talks().filter((talk) => talk.channel === 'whatsapp');
    const talk = own.find((item) => item.conversation.id === this.shown) ?? own[0];
    const isWriting = talk !== undefined && this.awaited.has(talk.conversation.id);
    const device = this.device === 'plain' || innerWidth < NARROW ? null : DEVICES[this.device];
    const screen = el(
      'div',
      { class: `wa-phone ${device ? `ph-screen is-${device.system}` : ''}` },
      device ? el('div', { class: `ph-status is-${device.cut}`, 'aria-hidden': 'true' }, el('b', {}, this.time(new Date().toISOString())), device.cut === 'none' ? null : el('i'), signs()) : null,
      el(
        'header',
        { class: 'wa-head' },
        device ? el('span', { class: 'ph-back' }, icon('back', 18)) : null,
        el('span', { class: 'wa-avatar' }, icon('bot', 17)),
        el('span', { class: 'wa-who' }, el('b', {}, bot), el('small', {}, isWriting ? words.phone.writing : words.phone.trial)),
        device ? el('span', { class: 'ph-calls', 'aria-hidden': 'true' }, icon('video', 18), icon('phone', 16)) : null,
      ),
      el('div', { class: 'wa-chat', role: 'log', 'aria-label': words.phone.title(talk?.contact.name ?? ''), 'data-end': true }, ...(talk ? this.turns(talk) : [el('div', { class: 'wa-nothing' }, icon('phone', 18), el('span', {}, words.phone.empty))]), isWriting ? el('div', { class: 'wa-out' }, el('div', { class: 'wa-bubble wa-typing' }, el('i'), el('i'), el('i'))) : null),
      talk ? this.compose(talk) : null,
      device ? el('span', { class: 'ph-home', 'aria-hidden': 'true' }) : null,
    );
    return [device ? this.framed(device, screen) : screen];
  }

  private framed(device: Device, screen: HTMLElement): HTMLElement {
    const { clientWidth, offsetTop } = this.around.root;
    const { zoom, height } = fitted(device, { width: (clientWidth || innerWidth) - AROUND, height: innerHeight - offsetTop - AROUND });
    const frame = el('div', { class: `ph is-${device.system} ${device.cut === 'none' ? 'has-button' : ''}` }, screen);
    for (const [name, value] of [['zoom', String(zoom)], ['width', `${device.width + 2 * device.rim}px`], ['height', `${height}px`], ['--ph-rim', `${device.rim}px`]] as const) frame.style.setProperty(name, value);
    return frame;
  }

  private compose(talk: Talk): HTMLElement {
    const { words } = this.around;
    const label = words.phone.write(talk.contact.name);
    const input = el('input', { name: 'person', placeholder: label, 'aria-label': label, autocomplete: 'off' });
    const send = (event: Event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      this.answer(talk, text);
    };
    return el('form', { class: 'wa-compose', onsubmit: send }, input, el('button', { 'aria-label': words.phone.send }, icon('send', 16)));
  }

  private turns(talk: Talk): Node[] {
    return talk.messages.flatMap((message) => {
      const isNew = !this.seen.has(message.id);
      this.seen.add(message.id);
      const nodes = this.turn(talk, message);
      if (isNew) nodes.forEach((node) => node.classList.add('is-new'));
      return nodes;
    });
  }

  private turn(talk: Talk, message: Message): HTMLElement[] {
    const { words, desk } = this.around;
    const time = el('time', {}, this.time(message.createdAt));
    if (message.role === 'event') {
      const text = words.inbox.events[message.event ?? 'other'];
      return text ? [el('div', { class: 'wa-note' }, icon(message.event === 'reopened' ? 'bot' : 'users', 12), el('span', {}, text))] : [];
    }
    if (message.role === 'user') return [el('div', { class: 'wa-in' }, el('div', { class: 'wa-bubble' }, el('p', {}, ...written(message.text)), time))];
    const content = desk.contents.get(message.id);
    const bubble = el('div', { class: 'wa-bubble' }, ...(content ? this.content(content) : [el('p', {}, ...written(forWhatsApp(message.text)))]), time);
    const presses = content ? this.presses(talk, message, content) : [];
    const out = el('div', { class: 'wa-out' }, content?.type === 'template' ? el('span', { class: 'wa-tag' }, icon('template', 11), content.name) : null, bubble, presses.length ? el('div', { class: 'wa-presses' }, ...presses) : null);
    const { delivery, role, author } = message;
    const mark = delivery ? el('small', { class: `wa-mark is-${delivery}` }, delivery === 'failed' ? icon('alert', 11) : ticks(delivery !== 'sent'), el('span', {}, words.phone.delivery[delivery])) : null;
    return [...(role === 'agent' && author ? [el('small', { class: 'wa-by' }, author)] : []), out, ...(mark ? [mark] : [])];
  }

  private media(kind: 'image' | 'video' | 'document' | 'audio', url: string, filename = ''): HTMLElement {
    const { words } = this.around;
    const name = filename || url.split(/[?#]/)[0]?.split('/').pop() || words.phone.document;
    if (kind === 'document') return el('span', { class: 'wa-doc' }, icon('document', 18), el('span', {}, name));
    const place = (text: string) => el('span', { class: `wa-media is-empty ${kind === 'audio' ? 'is-audio' : ''}` }, icon(kind, kind === 'audio' ? 18 : 26), el('small', {}, text));
    if (kind !== 'image' || EXAMPLE.test(url) || !/^https:/i.test(url)) return place(url.replace(/^https?:\/\//, ''));
    const picture = el('img', { class: 'wa-media', src: url, alt: '', referrerpolicy: 'no-referrer' });
    picture.addEventListener('error', () => picture.replaceWith(place(words.phone.noPicture)), { once: true });
    return picture;
  }

  private content(content: WhatsAppContent): Node[] {
    const paragraph = (text: string) => el('p', {}, ...written(text));
    if (content.type === 'media') return [this.media(content.media, content.url, content.filename), ...(content.caption ? [paragraph(content.caption)] : [])];
    const header = 'header' in content && content.header ? content.header : null;
    const top = !header ? null : typeof header === 'string' ? el('strong', { class: 'wa-title' }, header) : header.type === 'text' ? el('strong', { class: 'wa-title' }, header.text) : 'url' in header ? this.media(header.type, header.url, 'filename' in header ? header.filename : '') : null;
    const text = content.type === 'template' ? (content.preview ?? Object.values(content.values ?? {}).join(' · ')) : content.text;
    const footer = 'footer' in content && content.footer ? el('small', { class: 'wa-footer' }, content.footer) : null;
    return [top, text ? paragraph(text) : null, footer].filter((node): node is HTMLElement => node !== null);
  }

  private presses(talk: Talk, message: Message, content: WhatsAppContent): Node[] {
    const { words } = this.around;
    const press = (name: keyof typeof SHAPES, label: string, onclick: () => void) => el('button', { type: 'button', class: 'wa-press', onclick }, icon(name, 14), el('span', {}, label));
    if (content.type === 'buttons') return content.buttons.map(({ label }) => press('reply', label, () => this.answer(talk, label)));
    if (content.type === 'link') return [el('a', { class: 'wa-press', href: content.url }, icon('external', 14), el('span', {}, content.label))];
    if (content.type === 'location') return [press('location', words.phone.share, () => this.answer(talk, SHARED_PLACE))];
    if (content.type !== 'list') return [];
    const isOpen = this.list === message.id;
    const opener = press('list', content.button, () => {
      this.list = isOpen ? null : message.id;
      this.redraw();
    });
    opener.setAttribute('aria-expanded', String(isOpen));
    const row = ({ label, description }: { label: string; description?: string }) => el('button', { type: 'button', class: 'wa-row', onclick: () => this.answer(talk, label) }, el('span', {}, el('b', {}, label), description ? el('small', {}, description) : null), el('i', { 'aria-hidden': 'true' }));
    return [opener, ...(isOpen ? [el('div', { class: 'wa-rows' }, ...content.sections.map(({ title, rows }) => el('div', {}, title ? el('h6', {}, title) : null, ...rows.map(row))))] : [])];
  }
}
