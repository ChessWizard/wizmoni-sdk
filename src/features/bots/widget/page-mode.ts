import type { ChatLayout, ChatMode } from '../../../core/api/types';

const NAMES = ['theme', 'mode', 'colorScheme', 'bsTheme', 'colorMode'];

function said(element: HTMLElement | null): boolean | null {
  if (!element) return null;
  const words = [...element.classList, ...NAMES.map((name) => element.dataset[name] ?? '')].map((word) => word.toLowerCase());
  if (words.some((word) => /^(?:theme-)?dark(?:-(?:mode|theme))?$/.test(word))) return true;
  return words.some((word) => /^(?:theme-)?light(?:-(?:mode|theme))?$/.test(word)) ? false : null;
}

function painted(element: HTMLElement | null): boolean | null {
  const color = element ? /^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)(?:[, /]+([\d.]+))?\)/.exec(getComputedStyle(element).backgroundColor) : null;
  if (!color || (color[4] !== undefined && Number(color[4]) < 0.5)) return null;
  return 0.299 * Number(color[1]) + 0.587 * Number(color[2]) + 0.114 * Number(color[3]) < 110;
}

const query = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);

/** Whether the chat should be dark: as told, else like the page it is on. A chat that fills the page follows the device. */
export function isDark(mode: ChatMode, layout: ChatLayout): boolean {
  if (mode !== 'auto') return mode === 'dark';
  const { documentElement, body } = document;
  const told = said(documentElement) ?? said(body);
  if (told !== null) return told;
  const device = query()?.matches ?? false;
  if (layout === 'page') return device;
  return painted(body) ?? painted(documentElement) ?? (device && getComputedStyle(documentElement).colorScheme.includes('dark'));
}

/** Calls back when the page or the device may have changed between light and dark, or the page its language. */
export function onPageChange(handler: () => void): () => void {
  const device = query();
  const later = new Set<ReturnType<typeof setTimeout>>();
  const changed = () => {
    handler();
    const timer = setTimeout(() => {
      later.delete(timer);
      handler();
    }, 400);
    later.add(timer);
  };
  device?.addEventListener('change', changed);
  const observer = new MutationObserver(changed);
  const attributeFilter = ['lang', 'class', 'style', 'data-theme', 'data-mode', 'data-color-scheme', 'data-bs-theme', 'data-color-mode'];
  for (const element of [document.documentElement, document.body]) if (element) observer.observe(element, { attributes: true, attributeFilter });
  return () => {
    device?.removeEventListener('change', changed);
    observer.disconnect();
    later.forEach((timer) => clearTimeout(timer));
  };
}
