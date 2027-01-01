import type { ChatState } from '../../chat/state';
import { h, icon, iconButton, put, putText } from './dom';
import { ACCEPTED, PICTURES } from './files';
import type { Scene } from './scene';
import { troubleOf } from './thread';

const sizeOf = (bytes: number, locale: string) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1_000_000);

/** The place to write in, with files, a quote of the page and what is in the way of sending. */
export class Composer {
  readonly element: HTMLElement;
  readonly field: HTMLTextAreaElement;
  private readonly sender: HTMLButtonElement;
  private readonly attacher: HTMLButtonElement;
  private readonly picker: HTMLInputElement;
  private readonly tray = h('div', { class: 'tray' });
  private readonly count = h('span', { class: 'count', 'aria-live': 'polite' });
  private readonly notice = h('div', { class: 'notice', part: 'notice', role: 'status' });
  private files: File[] = [];
  private quoted = '';
  private refused = '';

  constructor(
    private readonly scene: Scene,
    private readonly typing: (letters: number) => void,
  ) {
    this.field = h('textarea', { rows: 1, part: 'input', enterkeyhint: 'send', autocomplete: 'off', oninput: () => this.changed(), onkeydown: (event: KeyboardEvent) => this.pressed(event), onpaste: (event: ClipboardEvent) => this.pasted(event), onblur: () => this.typing(0) });
    this.sender = h('button', { type: 'submit', class: 'send', part: 'send' }, icon('send'));
    this.attacher = iconButton('attach', '', () => this.picker.click(), { class: 'icon-button attach', part: 'attach' });
    this.picker = h('input', { type: 'file', multiple: true, hidden: true, accept: ACCEPTED, tabindex: -1, onchange: () => this.picked() });
    const form = h('form', { class: 'composer', part: 'composer', onsubmit: (event: Event) => this.submit(event) }, this.tray, h('div', { class: 'writing' }, this.attacher, this.field, this.count, this.sender), this.picker);
    form.addEventListener('pointerdown', (event) => {
      if ((event.target as Element).closest('button, textarea')) return;
      event.preventDefault();
      this.field.focus();
    });
    this.element = h('div', { class: 'foot' }, this.notice, form);
  }

  update(state: ChatState): void {
    const { words } = this.scene;
    const { config, conversation, problem, activity } = state;
    const label = words.say(conversation?.status === 'handoff' ? 'writeTeam' : 'write');
    put(this.field, 'placeholder', label);
    put(this.field, 'aria-label', label);
    put(this.sender, 'aria-label', words.say('send'));
    put(this.sender, 'title', words.say('send'));
    put(this.attacher, 'aria-label', words.say('attach'));
    put(this.attacher, 'title', words.say('attach'));
    put(this.attacher, 'hidden', !config?.features.files);
    const over = this.field.value.length + this.quote.length - (config?.limits.message ?? Number.POSITIVE_INFINITY);
    put(this.count, 'data-over', over > 0);
    putText(this.count, over > 0 ? words.say('tooLong', { count: over }) : over > -200 ? String(-over) : '');
    this.sender.disabled = over > 0 || !(this.field.value.trim() || this.files.length);
    const ended = conversation?.status === 'closed' && !activity;
    const text = this.refused || (problem && activity !== 'waiting' ? troubleOf(problem, words) : ended ? words.say('writeAgain') : '');
    putText(this.notice, text);
    if (ended && !this.refused && !problem) this.notice.append(h('button', { type: 'button', onclick: () => this.scene.client.startNew() }, words.say('startNew')));
    put(this.notice, 'data-tone', this.refused || problem ? 'bad' : null);
    put(this.notice, 'hidden', !text);
  }

  focus(): void {
    this.field.focus({ preventScroll: true });
  }

  /** Puts words into the field without sending them. */
  put(text: string): void {
    this.field.value = text;
    this.changed();
    this.focus();
  }

  /** Asks about something the person selected on the page. */
  about(text: string): void {
    this.quoted = text.replace(/\s+/g, ' ').trim();
    this.fillTray();
    this.focus();
  }

  add(chosen: readonly File[]): void {
    const { config } = this.scene.client.getState();
    if (!config?.features.files || !chosen.length) return;
    const { words } = this.scene;
    const { files: most, imageBytes, fileBytes, totalBytes = Number.POSITIVE_INFINITY } = config.limits;
    let total = this.files.reduce((sum, file) => sum + file.size, 0);
    this.refused = '';
    for (const file of chosen) {
      const limit = PICTURES.includes(file.type) ? imageBytes : fileBytes;
      if (/^(?:audio|video)\//.test(file.type)) this.refused = words.say('unreadable');
      else if (file.size > limit) this.refused = words.say('tooLarge', { name: file.name, size: sizeOf(limit, words.locale) });
      else if (this.files.length >= most) this.refused = words.say('tooMany', { count: most });
      else if (total + file.size > totalBytes) this.refused = words.say('tooHeavy', { size: sizeOf(totalBytes, words.locale) });
      else {
        this.files.push(file);
        total += file.size;
      }
    }
    this.fillTray();
    this.focus();
  }

  private get quote(): string {
    return this.quoted ? `> ${this.quoted}\n\n` : '';
  }

  private changed(): void {
    this.refused = '';
    this.field.style.height = 'auto';
    if (this.field.scrollHeight) this.field.style.height = `${this.field.scrollHeight}px`;
    this.typing(this.field.value.length);
    this.update(this.scene.client.getState());
  }

  private pressed(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    this.submit(event);
  }

  private pasted(event: ClipboardEvent): void {
    const files = [...(event.clipboardData?.files ?? [])];
    if (!files.length || !this.scene.client.getState().config?.features.files) return;
    event.preventDefault();
    this.add(files);
  }

  private picked(): void {
    this.add([...(this.picker.files ?? [])]);
    this.picker.value = '';
  }

  private submit(event: Event): void {
    event.preventDefault();
    this.update(this.scene.client.getState());
    if (this.sender.disabled) return;
    this.scene.ask(`${this.quote}${this.field.value.trim()}`, this.files);
    this.files = [];
    this.quoted = '';
    this.field.value = '';
    this.changed();
    this.fillTray();
  }

  private fillTray(): void {
    const { shelf, words } = this.scene;
    const without = (name: string, forget: () => void) =>
      iconButton('close', words.say('remove', { name }), () => {
        forget();
        this.refused = '';
        this.fillTray();
        this.focus();
      });
    this.tray.replaceChildren(
      ...(this.quoted ? [h('div', { class: 'quote' }, icon('quote'), h('span', {}, this.quoted), without(words.say('quote'), () => (this.quoted = '')))] : []),
      ...this.files.map((file, index) => h('div', { class: 'chosen' }, PICTURES.includes(file.type) ? h('img', { src: shelf.local(file), alt: '' }) : icon('file'), h('span', {}, file.name), without(file.name, () => (this.files = this.files.filter((_, at) => at !== index))))),
    );
    this.update(this.scene.client.getState());
  }
}
