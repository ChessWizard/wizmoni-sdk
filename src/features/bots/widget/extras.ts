import { h, icon } from './view/dom';

type Stop = () => void;

/** Ctrl K or ⌘ K. */
export function onShortcut(handler: () => void): Stop {
  const pressed = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.defaultPrevented) return;
    event.preventDefault();
    handler();
  };
  document.addEventListener('keydown', pressed);
  return () => document.removeEventListener('keydown', pressed);
}

const SHORTEST = 3;

/** Offers a button beside text the person selects on the page. */
export function onSelection({ into, host, label, handler }: { into: HTMLElement; host: HTMLElement; label: () => string; handler: (text: string) => void }): Stop {
  const words = h('span');
  const button = h('button', { type: 'button', class: 'selection', part: 'selection', hidden: true }, icon('quote'), words);
  into.append(button);
  let text = '';
  const hide = () => {
    button.hidden = true;
  };
  const look = () => {
    const selection = document.getSelection();
    text = selection?.toString().trim() ?? '';
    const node = selection?.anchorNode;
    const near = node instanceof Element ? node : node?.parentElement;
    if (text.length < SHORTEST || !selection?.rangeCount || !near || host.contains(near) || near.closest('input, textarea, [contenteditable]')) return hide();
    const box = selection.getRangeAt(0).getBoundingClientRect();
    if (!box.width) return hide();
    words.textContent = label();
    button.hidden = false;
    const left = Math.min(Math.max(box.left + box.width / 2 - button.offsetWidth / 2, 8), innerWidth - button.offsetWidth - 8);
    const top = box.top > button.offsetHeight + 16 ? box.top - button.offsetHeight - 8 : box.bottom + 8;
    button.style.setProperty('--x', `${left}px`);
    button.style.setProperty('--y', `${top}px`);
  };
  const later = () => setTimeout(look, 10);
  const changed = () => {
    if (document.getSelection()?.isCollapsed) hide();
  };
  button.addEventListener('pointerdown', (event) => event.preventDefault());
  button.addEventListener('click', () => {
    hide();
    handler(text);
  });
  document.addEventListener('pointerup', later);
  document.addEventListener('keyup', later);
  document.addEventListener('selectionchange', changed);
  addEventListener('scroll', hide, { passive: true, capture: true });
  return () => {
    button.remove();
    document.removeEventListener('pointerup', later);
    document.removeEventListener('keyup', later);
    document.removeEventListener('selectionchange', changed);
    removeEventListener('scroll', hide, { capture: true });
  };
}

/** Buttons of the page that open the chat: `data-wizmoni-open`, `data-wizmoni-close` and `data-wizmoni-ask="…"`. */
export function onTrigger(isMine: (bot: string) => boolean, { open, close, ask }: { open: () => void; close: () => void; ask: (text: string) => void }): Stop {
  const clicked = (event: MouseEvent) => {
    const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-wizmoni-open], [data-wizmoni-close], [data-wizmoni-ask]') : null;
    if (!trigger || !isMine(trigger.dataset.wizmoniBot ?? '')) return;
    event.preventDefault();
    if (trigger.dataset.wizmoniClose !== undefined) close();
    else if (trigger.dataset.wizmoniAsk) ask(trigger.dataset.wizmoniAsk);
    else open();
  };
  document.addEventListener('click', clicked);
  return () => document.removeEventListener('click', clicked);
}

let sound: AudioContext | null = null;

/** Two soft tones. Browsers stay silent until the person has touched the page. */
export function chime(): void {
  try {
    sound ??= new AudioContext();
    if (sound.state === 'suspended') return void sound.resume().catch(() => undefined);
    const now = sound.currentTime;
    for (const [index, pitch] of [659.25, 987.77].entries()) {
      const tone = sound.createOscillator();
      const volume = sound.createGain();
      const from = now + index * 0.11;
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0, from);
      volume.gain.linearRampToValueAtTime(0.06, from + 0.015);
      volume.gain.exponentialRampToValueAtTime(0.0001, from + 0.5);
      tone.connect(volume).connect(sound.destination);
      tone.start(from);
      tone.stop(from + 0.55);
    }
  } catch {
    return;
  }
}
