import type { ChatState } from '../../chat/state';
import type { FullLook } from '../look';
import { h, put, reducedMotion } from './dom';

/** What the face shows of what is going on. */
export type Mood = 'idle' | 'listening' | 'thinking' | 'reading' | 'talking' | 'happy' | 'waiting' | 'sorry' | 'asleep';

const FILM = /^data:video\/|\.(?:mp4|webm)(?:[?#]|$)/i;
const STILL = /jpe?g|svg/i;

/** A picture or a short film, as its address says. People who asked their device for less motion see it standing still. */
function pictureOf(address: string, kind: 'still' | 'busy', failed: () => void): HTMLElement {
  if (FILM.test(address)) {
    const film = h('video', { class: kind, src: address, loop: true, autoplay: !reducedMotion(), playsinline: true, preload: 'auto', disablepictureinpicture: true, tabindex: -1 });
    film.muted = true;
    film.addEventListener('error', failed);
    return film;
  }
  const picture = h('img', { class: kind, src: address, alt: '', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
  picture.addEventListener('error', failed);
  if (reducedMotion() && !STILL.test(address)) {
    picture.addEventListener('load', () => {
      const first = h('canvas', { class: kind, width: picture.naturalWidth, height: picture.naturalHeight });
      first.getContext('2d')?.drawImage(picture, 0, 0);
      picture.replaceWith(first);
    });
  }
  return picture;
}

/** The bot's face: two eyes that look around, blink, think and are glad. A picture takes their place when there is one. */
export class Face {
  readonly element = h('span', { class: 'face', part: 'face', 'aria-hidden': 'true' }, h('span', { class: 'eyes' }, h('i'), h('i')));
  /** Called when a picture turns out not to be there. */
  changed: (() => void) | undefined;
  private shown = '\n';

  constructor(readonly isOnButton = false) {}

  get hasPicture(): boolean {
    return this.element.hasAttribute('data-picture');
  }

  set mood(mood: Mood) {
    put(this.element, 'data-mood', mood);
  }

  /** A picture instead of the eyes, and another one for while the bot thinks and writes. */
  show(address: string, busy = ''): void {
    const { element } = this;
    const wanted = `${address}\n${busy}`;
    if (wanted === this.shown) return;
    this.shown = wanted;
    for (const [kind, from] of [['still', address], ['busy', busy]] as const) {
      const mark = kind === 'still' ? 'data-picture' : 'data-busy';
      const gone = () => {
        element.querySelector(`.${kind}`)?.remove();
        put(element, mark, false);
      };
      gone();
      if (!from) continue;
      const picture = pictureOf(from, kind, () => {
        if (picture.parentNode !== element) return;
        gone();
        this.changed?.();
      });
      element.append(picture);
      put(element, mark, true);
    }
  }

  look(x: number, y: number): void {
    this.element.style.setProperty('--look-x', x.toFixed(2));
    this.element.style.setProperty('--look-y', y.toFixed(2));
  }
}

const GLAD_MS = 1_800;
const TIRED_MS = 90_000;

/** Decides what the faces show and where they look. */
export class Moods {
  private readonly faces: Face[] = [];
  private gladUntil = 0;
  private stirredAt = Date.now();
  private typed = 0;
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private wasWriting = false;

  constructor(private readonly refresh: () => void) {}

  add(face: Face): Face {
    this.faces.push(face);
    face.changed = this.refresh;
    return face;
  }

  /** Pictures instead of the eyes: one for the button, one for the window, and one for while the bot is busy. */
  wear({ avatarUrl, launcherUrl, avatarBusyUrl }: Pick<FullLook, 'avatarUrl' | 'launcherUrl' | 'avatarBusyUrl'>): void {
    for (const face of this.faces) face.show((face.isOnButton && launcherUrl) || avatarUrl, avatarBusyUrl);
  }

  /** Follows the pointer with the eyes until it is ended. */
  start(): () => void {
    const canHover = typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches;
    const move = (event: PointerEvent) => {
      const slept = this.isTired();
      this.stirredAt = Date.now();
      if (slept) this.refresh();
      if (this.typed || this.frame || reducedMotion()) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        for (const face of this.faces) {
          const box = face.element.getBoundingClientRect();
          if (!box.width) continue;
          const x = event.clientX - (box.left + box.width / 2);
          const y = event.clientY - (box.top + box.height / 2);
          const far = Math.hypot(x, y) + 90;
          face.look(x / far, y / far);
        }
      });
    };
    if (canHover) document.addEventListener('pointermove', move, { passive: true });
    return () => {
      document.removeEventListener('pointermove', move);
      cancelAnimationFrame(this.frame);
      clearTimeout(this.timer);
      this.frame = 0;
    };
  }

  /** Somebody writes: the eyes go along with the letters. 0 when the field is empty again. */
  typing(letters: number): void {
    this.typed = letters;
    this.stirredAt = Date.now();
    if (letters) for (const face of this.faces) face.look(((letters % 34) / 17 - 1) * 0.8, 0.85);
    this.refresh();
  }

  update({ activity, phase, items }: ChatState): Mood {
    const now = Date.now();
    if (this.wasWriting && !activity) this.gladUntil = now + GLAD_MS;
    if (activity) this.stirredAt = now;
    this.wasWriting = activity === 'writing';
    const mood = this.moodOf(activity, phase === 'failed' || items.at(-1)?.state === 'failed', now);
    for (const face of this.faces) face.mood = mood;
    clearTimeout(this.timer);
    const next = mood === 'happy' ? this.gladUntil - now : mood === 'idle' ? this.stirredAt + TIRED_MS - now : 0;
    if (next > 0) this.timer = setTimeout(this.refresh, next + 20);
    return mood;
  }

  private isTired(now = Date.now()): boolean {
    return now - this.stirredAt >= TIRED_MS;
  }

  private moodOf(activity: ChatState['activity'], failed: boolean, now: number): Mood {
    if (activity) return activity === 'writing' ? 'talking' : activity;
    if (now < this.gladUntil) return 'happy';
    if (this.typed) return 'listening';
    if (failed) return 'sorry';
    return this.isTired(now) ? 'asleep' : 'idle';
  }
}
