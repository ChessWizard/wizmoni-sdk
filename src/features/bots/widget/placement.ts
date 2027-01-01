import type { Store } from '../chat/surroundings';
import { readJson, storeOf } from '../chat/surroundings';
import type { FullLook } from './look';
import { onPull } from './pull';
import type { Box, Place, Size, Spot } from './room';
import { atSpot, besideOf, inCorner, inMiddle, overBar, placeOf, room, snapped, spotOf, within, writePlace } from './room';
import { put } from './view/dom';

/** What can be moved: the button that opens the chat, or its window. */
export type ChatPart = 'button' | 'window';

export interface ChatMove {
  part: ChatPart;
  /** From the left and from the top of the page, such as `72% 40%`. Null when it went back to where it belongs. */
  position: string | null;
}

interface Kept extends Record<ChatPart, Spot | null> {
  size: Size | null;
}

const NOTHING: Kept = { button: null, window: null, size: null };
const STEP = 24;
const LEAST: Size = { width: 300, height: 340 };
const ARROWS: Partial<Record<string, readonly [number, number]>> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

export interface PlacementParts {
  root: HTMLElement;
  dock: HTMLElement;
  opener: HTMLElement;
  panel: HTMLElement;
  header: HTMLElement;
  /** The corner people pull to change the size of the window. */
  grip: HTMLElement;
  /** As large as the window will be once it has stopped growing or shrinking. */
  gauge: HTMLElement;
}

/** Puts the closed chat and its window on the page, and lets people drag them where they like. */
export class Placement {
  private kept = NOTHING;
  private memory: FullLook['rememberPlace'] | null = null;
  private store: Store | null = null;
  private grow: Spot | null = null;
  private most = 0;
  private readonly told = new Set<ChatPart>();

  constructor(
    private readonly parts: PlacementParts,
    private readonly key: string,
    private readonly look: () => FullLook,
    private readonly tell: (move: ChatMove) => void,
  ) {}

  start(): () => void {
    const update = () => this.update();
    const visual = typeof visualViewport === 'undefined' ? null : visualViewport;
    addEventListener('resize', update);
    visual?.addEventListener('resize', update);
    visual?.addEventListener('scroll', update);
    const stops = [this.moving('button'), this.moving('window'), this.sizing()];
    return () => {
      removeEventListener('resize', update);
      visual?.removeEventListener('resize', update);
      visual?.removeEventListener('scroll', update);
      stops.forEach((stop) => stop());
    };
  }

  /** A narrow screen, where the chat takes all of it. */
  get isPhone(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(max-width: 480px)').matches;
  }

  /** Something is not where or not as large as it was made, so it can be put back. */
  get isMoved(): boolean {
    return Boolean(this.spotFor('button') ?? this.spotFor('window') ?? this.size);
  }

  /** Moves a part for the page. Null puts it back to where it belongs. */
  moveTo(part: ChatPart, spot: Spot | null): void {
    if (spot) this.told.add(part);
    else this.told.delete(part);
    this.move(part, spot);
    this.settle(part);
  }

  putBack(): void {
    const moved = (['button', 'window'] as const).filter((part) => this.spotFor(part));
    this.told.clear();
    this.kept = NOTHING;
    this.update();
    this.save();
    for (const part of moved) this.tell({ part, position: null });
  }

  update(): void {
    const { root, dock, opener, panel, gauge } = this.parts;
    const look = this.look();
    const { layout } = look;
    this.recall(look.rememberPlace);
    const visual = typeof visualViewport === 'undefined' ? null : visualViewport;
    if (visual && this.isPhone) {
      root.style.setProperty('--screen-height', `${visual.height}px`);
      root.style.setProperty('--screen-top', `${visual.offsetTop}px`);
    }
    const own = this.size;
    put(root, 'data-sized', Boolean(own));
    root.style.setProperty('--own-wide', own ? `${own.width}px` : '');
    root.style.setProperty('--own-tall', own ? `${own.height}px` : '');
    const spot = this.spotFor('button') ?? look.place;
    if (spot && !dock.hasAttribute('data-placed')) this.leaveCorner(opener.getBoundingClientRect());
    const [low, side] = spot ? [spot.y > 0.5 ? 'bottom' : 'top', spot.x < 0.5 ? 'left' : 'right'] : look.corner.split('-');
    put(root, 'data-corner', `${low}-${side}`);
    put(dock, 'data-side', side ?? 'right');
    put(dock, 'data-low', low === 'bottom');
    put(dock, 'data-placed', Boolean(spot));
    const box = opener.getBoundingClientRect();
    const base = spot ? { ...placeOf(spot, box), width: opener.offsetWidth, height: opener.offsetHeight } : box;
    if (spot) this.standAt(base);
    if (layout !== 'bubble' && layout !== 'bar' && layout !== 'popup') return this.showGrip(layout === 'sidebar' ? { x: side === 'left' ? 1 : -1, y: 0 } : null);
    const place = this.placeFor(look, base, { width: gauge.offsetWidth, height: gauge.offsetHeight }, spot);
    const origin = base.width ? `${base.left + base.width / 2 - place.left}px ${base.top + base.height / 2 - place.top}px` : '50% 100%';
    for (const [name, value] of [['--panel-x', `${Math.round(place.left)}px`], ['--panel-y', `${Math.round(place.top)}px`], ['--panel-most', `${Math.round(place.most)}px`], ['--panel-from', origin]] as const) panel.style.setProperty(name, value);
    this.most = place.most;
    this.showGrip(place.grow);
  }

  private standAt({ left, top }: { left: number; top: number }): void {
    const { style } = this.parts.dock;
    style.setProperty('--dock-x', `${left}px`);
    style.setProperty('--dock-y', `${top}px`);
  }

  /** On its way to a place of its own it sets off from where it is, instead of flying in from the edge of the page. */
  private leaveCorner(box: Box): void {
    if (!box.width) return;
    const { dock } = this.parts;
    dock.style.transition = 'none';
    this.standAt(box);
    put(dock, 'data-placed', true);
    dock.getBoundingClientRect();
    dock.style.transition = '';
  }

  private get size(): Size | null {
    return this.look().resizable ? this.kept.size : null;
  }

  private spotFor(part: ChatPart): Spot | null {
    return this.allows(part) || this.told.has(part) ? this.kept[part] : null;
  }

  private allows(part: ChatPart): boolean {
    const { draggable, dragPart, layout } = this.look();
    if (!draggable || (dragPart !== 'both' && dragPart !== part) || layout === 'inline' || layout === 'page') return false;
    return part === 'button' || (layout !== 'sidebar' && !this.isPhone);
  }

  private placeFor(look: FullLook, base: Box, size: Size, spot: Spot | null): Place {
    const free = this.spotFor('window');
    if (free) return atSpot(free, size);
    if (look.layout === 'popup') return inMiddle(size);
    if (base.width) return look.layout === 'bar' ? overBar(base, size) : besideOf(base, size);
    if (look.layout === 'bar') return inMiddle(size);
    return spot ? atSpot(spot, size) : inCorner(size, look.corner);
  }

  private showGrip(grow: Spot | null): void {
    this.grow = this.look().resizable && !this.isPhone ? grow : null;
    const { grip } = this.parts;
    put(grip, 'hidden', !this.grow);
    if (this.grow) put(grip, 'data-at', [this.grow.y && (this.grow.y < 0 ? 'top' : 'bottom'), this.grow.x < 0 ? 'left' : 'right'].filter(Boolean).join('-'));
  }

  private recall(memory: FullLook['rememberPlace']): void {
    if (memory === this.memory) return;
    this.memory = memory;
    this.store = memory === 'never' ? null : storeOf(memory === 'tab' ? 'sessionStorage' : 'localStorage');
    this.kept = { ...NOTHING, ...(this.store && readJson<Kept>(this.store, this.key)) };
  }

  private save(): void {
    if (this.kept.button ?? this.kept.window ?? this.kept.size) this.store?.set(this.key, JSON.stringify(this.kept));
    else this.store?.remove(this.key);
  }

  private move(part: ChatPart, spot: Spot | null): void {
    this.kept = { ...this.kept, [part]: spot };
    this.update();
  }

  private settle(part: ChatPart): void {
    this.save();
    const spot = this.kept[part];
    this.tell({ part, position: spot && writePlace(spot) });
  }

  private held(what: 'dock' | 'window' | 'size' | null): void {
    put(this.parts.root, 'data-dragging', what);
  }

  private moving(part: ChatPart): () => void {
    const { opener, header, panel } = this.parts;
    const [handle, moved] = part === 'button' ? [opener, opener] : [header, panel];
    const allowed = () => this.allows(part) && !this.parts.root.hasAttribute('data-embedded');
    const by = (box: Box, x: number, y: number) => this.move(part, spotOf({ left: box.left + x, top: box.top + y, width: box.width, height: box.height }));

    const stop = onPull(handle, (down) => {
      if (!allowed() || (part === 'window' && (down.target as Element).closest('button, a, input, .menu'))) return null;
      const box = moved.getBoundingClientRect();
      return {
        begin: () => this.held(part === 'button' ? 'dock' : 'window'),
        move: (x, y) => by(box, x, y),
        end: (hasMoved) => {
          this.held(null);
          if (!hasMoved) return;
          const spot = this.kept[part];
          if (spot && part === 'button') this.move(part, snapped(spot, this.look().snap, box));
          this.settle(part);
        },
      };
    });

    const nudged = (event: KeyboardEvent) => {
      const step = ARROWS[event.key];
      if (!step || !event.altKey || !allowed()) return;
      event.preventDefault();
      event.stopPropagation();
      by(moved.getBoundingClientRect(), ...step);
      this.settle(part);
    };
    const back = () => {
      if (part === 'window' && allowed()) this.moveTo(part, null);
    };

    handle.addEventListener('keydown', nudged);
    handle.addEventListener('dblclick', back);
    return () => {
      stop();
      handle.removeEventListener('keydown', nudged);
      handle.removeEventListener('dblclick', back);
    };
  }

  private sizing(): () => void {
    const { grip, panel } = this.parts;
    const resize = (box: Box, x: number, y: number) => {
      const { grow } = this;
      if (!grow) return;
      const width = within(box.width + x * grow.x, LEAST.width, room().width);
      const height = grow.y ? within(box.height + y * grow.y, LEAST.height, this.most) : (this.kept.size ?? box).height;
      const window = this.spotFor('window') ? spotOf({ left: box.left, top: box.top, width, height }) : this.kept.window;
      this.kept = { ...this.kept, size: { width, height }, window };
      this.update();
    };
    const stop = onPull(grip, () => {
      const box = panel.getBoundingClientRect();
      return {
        begin: () => this.held('size'),
        move: (x, y) => resize(box, x, y),
        end: (hasMoved) => {
          this.held(null);
          if (hasMoved) this.save();
        },
      };
    });
    const nudged = (event: KeyboardEvent) => {
      const step = ARROWS[event.key];
      if (!step || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      resize(panel.getBoundingClientRect(), ...step);
      this.save();
    };
    const back = () => {
      this.kept = { ...this.kept, size: null };
      this.update();
      this.save();
    };
    grip.addEventListener('keydown', nudged);
    grip.addEventListener('dblclick', back);
    return () => {
      stop();
      grip.removeEventListener('keydown', nudged);
      grip.removeEventListener('dblclick', back);
    };
  }
}
