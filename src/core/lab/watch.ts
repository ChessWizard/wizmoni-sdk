import type { Words } from '../manifest';
import { MadeUpPage, addBase, addStyle, el, setPage } from './pages';
import type { Chapter } from './protocol';
import css from './watch.css';

const LOOK_MS = 1_000;
const LEAST_MS = 900;
const GLIDE_MS = 480;
const PRESS_MS = 170;
const PULL_MS = 800;
const LETTER_MS = 45;
/** How soon a wait notices that it goes faster, slower or not at all. */
const BEAT_MS = 100;
const STEP_MS = 16;
/** The share of a look it takes to read what is tried next, and what a new chapter is about. */
const READ = 0.45;
const READ_CHAPTER = 2.4;
const SVG = 'http://www.w3.org/2000/svg';
const ARROW = 'M5 3v17l4.4-4 2.6 6.2 3-1.3-2.6-6.1h6.1z';

interface Point {
  x: number;
  y: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const eased = (share: number) => share * share * (3 - 2 * share);

function middleOf(element: Element): Point {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

function drawHand(): HTMLElement {
  const arrow = document.createElementNS(SVG, 'svg');
  const path = document.createElementNS(SVG, 'path');
  arrow.setAttribute('viewBox', '0 0 24 24');
  path.setAttribute('d', ARROW);
  arrow.append(path);
  const hand = el('div', { class: 'lab-hand', 'aria-hidden': 'true' });
  hand.append(arrow);
  return hand;
}

/**
 * The eyes of somebody who watches a check. What is tried stands on a made-up page, a hand goes to what is pressed, and
 * there is time to see what comes of it. Without a speed nobody watches, and nothing takes longer than it has to.
 */
export class Watch {
  private readonly hand = drawHand();
  private readonly code = el('code');
  private readonly output = el('output');
  private readonly card = el('div', { class: 'lab-call' }, this.code, this.output);
  private page: MadeUpPage | null = null;
  private at: Point = { x: 0, y: 0 };

  constructor(
    private speed: number | null,
    private readonly language: string,
    private readonly signal: AbortSignal,
  ) {}

  get isOn(): boolean {
    return this.speed !== null;
  }

  /** The language of whoever watches. English when nobody does. */
  get tongue(): keyof Words {
    return this.isOn && this.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  }

  /** Goes on twice as fast at 2, stands still at 0, and without a speed waits for nobody any more. */
  go(speed: number | null): void {
    this.speed = speed;
  }

  /** How long something may take that is there to be seen. */
  ms(usual: number): number {
    return this.speed === null ? 0 : usual / (this.speed || 1);
  }

  /** Leaves everything as it is for a moment, or for a share of one. */
  look(share = 1): Promise<void> {
    return this.pass(LOOK_MS * share);
  }

  /** Time to read what is tried next. */
  read(): Promise<void> {
    return this.look(READ);
  }

  /** Lets nothing be over before it could be noticed. */
  since(began: number): Promise<void> {
    return this.pass(LEAST_MS - (performance.now() - began) * (this.speed ?? 0));
  }

  /** Says what the next checks are about, on a page of its own. */
  async introduce({ name, about }: Omit<Chapter, 'checks'>, step: string): Promise<void> {
    if (!this.isOn) return;
    this.clear();
    const title = el('section', { class: 'lab-title' }, el('small', {}, step), el('h1', {}, name[this.tongue]), about ? el('p', {}, about[this.tongue]) : null);
    document.body.append(title);
    await this.look(READ_CHAPTER);
    title.remove();
  }

  /** The place in a made-up page for what belongs inside one. Null when nobody watches. */
  stage(shape: 'over' | 'inside' | 'all', mode: 'light' | 'dark' = 'light'): HTMLElement | null {
    this.card.remove();
    if (!this.isOn) return this.leavePage();
    this.dress();
    this.page ??= new MadeUpPage();
    this.page.draw({ page: { kind: 'shop', mode }, language: this.tongue, person: null }, shape);
    return this.page.place;
  }

  /** Goes to something and presses it. It is only shown: what then happens is up to the check. */
  async press(element: Element | null | undefined): Promise<void> {
    if (!this.isOn || !element) return;
    await this.goTo(element);
    this.hand.classList.add('is-down');
    await this.pass(PRESS_MS);
    this.hand.classList.remove('is-down');
  }

  /** Pulls at something the way a finger does. */
  async pull(from: HTMLElement, x: number, y: number): Promise<void> {
    if (this.isOn) await this.goTo(from);
    const start = middleOf(from);
    const send = (target: EventTarget, type: string, share: number) => target.dispatchEvent(new PointerEvent(type, { clientX: start.x + x * share, clientY: start.y + y * share, pointerId: 71, button: 0, bubbles: true, composed: true, cancelable: true }));
    send(from, 'pointerdown', 0);
    this.hand.classList.add('is-down');
    this.hand.style.transitionDuration = '0s';
    let done = 0;
    for (let last = performance.now(); done < 1 && this.isOn && !this.signal.aborted; ) {
      await wait(STEP_MS);
      const now = performance.now();
      done = Math.min(1, done + ((now - last) * (this.speed ?? 0)) / PULL_MS);
      last = now;
      send(window, 'pointermove', eased(done));
      this.put({ x: start.x + x * eased(done), y: start.y + y * eased(done) });
    }
    if (done < 1) for (const share of [0.3, 0.7, 1]) send(window, 'pointermove', share);
    send(window, 'pointerup', 1);
    this.hand.classList.remove('is-down');
  }

  /** Writes into a field letter by letter. */
  async write(field: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
    await this.press(field);
    for (const letter of text) {
      field.value += letter;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await this.pass(LETTER_MS);
    }
  }

  /** Writes out a line of code, above what comes of it. */
  tell(code: string): void {
    if (!this.isOn) return;
    this.clear();
    this.code.textContent = code;
    this.output.textContent = '…';
    this.output.className = '';
    document.body.prepend(this.card);
    document.documentElement.style.setProperty('--above', `${this.card.offsetTop + this.card.offsetHeight}px`);
  }

  /** What the code gave. */
  gave(value: string): void {
    this.output.textContent = value;
    this.output.className = 'is-there';
  }

  /** Takes everything away that is only there to be seen. */
  clear(): void {
    this.leavePage();
    this.card.remove();
    this.hand.remove();
    document.documentElement.style.removeProperty('--above');
    if (this.isOn) this.dress();
  }

  private dress(): void {
    addBase();
    addStyle('lab-watch', css);
    setPage('light', this.tongue);
  }

  private leavePage(): null {
    this.page?.end();
    this.page = null;
    return null;
  }

  private async goTo(element: Element): Promise<void> {
    const at = middleOf(element);
    this.hand.style.transitionDuration = '0s';
    if (!this.hand.isConnected) {
      document.body.append(this.hand);
      this.put({ x: at.x - 220, y: at.y - 150 });
    }
    void this.hand.offsetWidth;
    const takes = Math.min(GLIDE_MS, 160 + Math.hypot(at.x - this.at.x, at.y - this.at.y));
    this.hand.style.transitionDuration = `${this.ms(takes)}ms`;
    this.put(at);
    await this.pass(takes + 60);
  }

  private put(at: Point): void {
    this.at = at;
    this.hand.style.transform = `translate(${at.x - 5}px, ${at.y - 3}px)`;
  }

  /** Time that goes by at the speed of whoever watches, also when they change it meanwhile. */
  private async pass(ms: number): Promise<void> {
    let left = ms;
    for (let last = performance.now(); left > 0 && this.speed !== null && !this.signal.aborted; ) {
      await wait(this.speed ? Math.min(left / this.speed, BEAT_MS) : BEAT_MS);
      const now = performance.now();
      left -= (now - last) * (this.speed ?? 0);
      last = now;
    }
  }
}
