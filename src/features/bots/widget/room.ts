/** A place on the page as a share of the room there is, so that it fits any window. */
export interface Spot {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Box extends Size {
  left: number;
  top: number;
}

/** Where a window goes, how high it may be there, and how it grows when its free corner is pulled: which way, and twice where it stays in the middle. */
export interface Place {
  left: number;
  top: number;
  most: number;
  grow: Spot;
}

export type Snap = 'none' | 'side' | 'edge' | 'corner';

const MARGIN = 12;
const APART = 14;
const LOW = 440;

export const within = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));
export const viewport = (): Size => ({ width: document.documentElement.clientWidth || innerWidth, height: innerHeight });

/** The most a window can have of the page. */
export function room(): Size {
  const { width, height } = viewport();
  return { width: width - 2 * MARGIN, height: height - 2 * MARGIN };
}

const PLACE = /^\s*(\d{1,3}(?:\.\d+)?)\s*%?[\s,]+(\d{1,3}(?:\.\d+)?)\s*%?\s*$/;

/** Reads `72% 40%`: from the left and from the top of the page. */
export function readPlace(text: string): Spot | null {
  const [, x, y] = PLACE.exec(text) ?? [];
  return x && y ? { x: within(Number(x) / 100, 0, 1), y: within(Number(y) / 100, 0, 1) } : null;
}

export const writePlace = ({ x, y }: Spot): string => `${Math.round(x * 1_000) / 10}% ${Math.round(y * 1_000) / 10}%`;

export function spotOf({ left, top, width, height }: Box): Spot {
  const all = room();
  return { x: within((left - MARGIN) / Math.max(1, all.width - width), 0, 1), y: within((top - MARGIN) / Math.max(1, all.height - height), 0, 1) };
}

export function placeOf({ x, y }: Spot, { width, height }: Size): { left: number; top: number } {
  const all = room();
  return { left: MARGIN + x * Math.max(0, all.width - width), top: MARGIN + y * Math.max(0, all.height - height) };
}

export function snapped({ x, y }: Spot, snap: Snap, { width, height }: Size): Spot {
  if (snap === 'corner') return { x: Math.round(x), y: Math.round(y) };
  if (snap === 'side') return { x: Math.round(x), y };
  if (snap !== 'edge') return { x, y };
  const view = viewport();
  const across = Math.min(x, 1 - x) * (view.width - width);
  const down = Math.min(y, 1 - y) * (view.height - height);
  return across <= down ? { x: Math.round(x), y } : { x, y: Math.round(y) };
}

/** Where a window of this size goes when it belongs to the closed chat: above or below it, or beside it when neither has enough room. */
export function besideOf(dock: Box, size: Size): Place {
  const view = viewport();
  const above = dock.top - APART - MARGIN;
  const below = view.height - dock.top - dock.height - APART - MARGIN;
  const isRight = dock.left + dock.width / 2 > view.width / 2;
  const sideRoom = isRight ? dock.left - APART - MARGIN : view.width - dock.left - dock.width - APART - MARGIN;
  const x = isRight ? -1 : 1;
  if (Math.max(above, below) < Math.min(LOW, size.height) && sideRoom >= size.width) {
    const most = view.height - 2 * MARGIN;
    const height = Math.min(size.height, most);
    return { most, left: isRight ? dock.left - APART - size.width : dock.left + dock.width + APART, top: within(dock.top + dock.height / 2 - height / 2, MARGIN, view.height - height - MARGIN), grow: { x, y: 2 } };
  }
  const isUp = above >= below;
  const most = Math.max(isUp ? above : below, 200);
  const height = Math.min(size.height, most);
  const left = within(isRight ? dock.left + dock.width - size.width : dock.left, MARGIN, view.width - size.width - MARGIN);
  return { most, left, top: isUp ? dock.top - APART - height : dock.top + dock.height + APART, grow: { x, y: isUp ? -1 : 1 } };
}

/** Over the bar it grew out of, as wide as it likes to both sides. */
export function overBar(dock: Box, size: Size): Place {
  const view = viewport();
  const isUp = dock.top + dock.height / 2 > view.height / 2;
  const most = isUp ? dock.top + dock.height - MARGIN : view.height - dock.top - MARGIN;
  const height = Math.min(size.height, most);
  return { most, left: within(dock.left + dock.width / 2 - size.width / 2, MARGIN, view.width - size.width - MARGIN), top: isUp ? dock.top + dock.height - height : dock.top, grow: { x: 2, y: isUp ? -1 : 1 } };
}

export function inCorner({ width, height }: Size, corner: string): Place {
  const view = viewport();
  const most = room().height;
  const isLeft = corner.endsWith('left');
  const isTop = corner.startsWith('top');
  return { most, left: isLeft ? MARGIN : view.width - width - MARGIN, top: isTop ? MARGIN : view.height - Math.min(height, most) - MARGIN, grow: { x: isLeft ? 1 : -1, y: isTop ? 1 : -1 } };
}

export function inMiddle({ width, height }: Size): Place {
  const view = viewport();
  const most = room().height;
  return { most, left: (view.width - width) / 2, top: Math.max(MARGIN, (view.height - Math.min(height, most)) / 2), grow: { x: 2, y: 2 } };
}

/** At a place of its own. */
export function atSpot(spot: Spot, { width, height }: Size): Place {
  const most = room().height;
  return { ...placeOf(spot, { width, height: Math.min(height, most) }), most, grow: { x: 1, y: 1 } };
}
