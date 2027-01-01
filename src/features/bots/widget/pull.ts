export interface Pull {
  /** It really moves now. */
  begin(): void;
  /** How far it is from where it was taken. */
  move(x: number, y: number): void;
  /** Whether it was let go after it had moved. */
  end(hasMoved: boolean): void;
}

const SLACK = 6;

/** Stays with the pointer when it leaves the handle. It may be gone by then. */
function hold(handle: HTMLElement, pointer: number): void {
  try {
    handle.setPointerCapture(pointer);
  } catch {
    return;
  }
}

/** Follows a finger or a pointer that pulls at something. What hardly moves is a click and stays one, and a picture on the handle is not carried away by the browser. */
export function onPull(handle: HTMLElement, take: (down: PointerEvent) => Pull | null): () => void {
  let stop: ((hasMoved: boolean) => void) | null = null;

  const pressed = (down: PointerEvent) => {
    const pull = stop || down.button !== 0 ? null : take(down);
    if (!pull) return;
    let moves = false;
    const drag = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      const x = event.clientX - down.clientX;
      const y = event.clientY - down.clientY;
      if (!moves && Math.hypot(x, y) < SLACK) return;
      if (!moves) {
        moves = true;
        hold(handle, down.pointerId);
        pull.begin();
      }
      pull.move(x, y);
    };
    const letGo = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      if (moves) {
        const swallow = (click: Event) => {
          click.stopPropagation();
          click.preventDefault();
        };
        handle.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => handle.removeEventListener('click', swallow, { capture: true }), 0);
      }
      stop?.(moves);
    };
    stop = (hasMoved) => {
      removeEventListener('pointermove', drag);
      for (const type of ['pointerup', 'pointercancel'] as const) removeEventListener(type, letGo);
      stop = null;
      pull.end(hasMoved);
    };
    addEventListener('pointermove', drag);
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, letGo);
  };

  const keepPicture = (event: Event) => event.preventDefault();

  handle.addEventListener('pointerdown', pressed);
  handle.addEventListener('dragstart', keepPicture);
  return () => {
    stop?.(false);
    handle.removeEventListener('pointerdown', pressed);
    handle.removeEventListener('dragstart', keepPicture);
  };
}
