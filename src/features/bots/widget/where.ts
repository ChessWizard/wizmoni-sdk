import type { ChatDevices } from '../../../core/api/types';
import type { Store } from '../chat/surroundings';

const asPattern = (text: string) =>
  new RegExp(
    `^${text
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\/\*+$/, '(?:/.*)?')
      .replace(/(?<![.)])\*+/g, '.*')}/?$`,
  );

/** Whether the chat belongs on a page. `/help/*` is /help and everything below it, `!/checkout` every page but that one. */
export function fitsPage(pages: readonly string[], { host, pathname }: Pick<Location, 'host' | 'pathname'>): boolean {
  const isThis = (page: string) => {
    const wanted = page.replace(/^https?:\/\//, '');
    return asPattern(wanted).test(wanted.startsWith('/') || wanted.startsWith('*') ? pathname : host + pathname);
  };
  const only = pages.filter((page) => !page.startsWith('!'));
  return !pages.some((page) => page.startsWith('!') && isThis(page.slice(1))) && (!only.length || only.some(isThis));
}

export const fitsDevice = (devices: ChatDevices, isPhone: boolean) => devices === 'all' || (devices === 'phone') === isPhone;

/** Calls back when the address changes without a new page, as in applications that draw their pages themselves. */
export function onAddressChange(handler: () => void): () => void {
  let known = location.href;
  const look = () => {
    if (location.href === known) return;
    known = location.href;
    handler();
  };
  const { navigation } = window as { navigation?: EventTarget };
  const timer = navigation ? undefined : setInterval(look, 500);
  navigation?.addEventListener('currententrychange', look);
  addEventListener('popstate', look);
  return () => {
    clearInterval(timer);
    navigation?.removeEventListener('currententrychange', look);
    removeEventListener('popstate', look);
  };
}

/** Calls back when the window becomes as narrow as a phone, or wider again. */
export function onDeviceChange(handler: () => void): () => void {
  const phone = typeof matchMedia === 'function' ? matchMedia('(max-width: 480px)') : null;
  phone?.addEventListener('change', handler);
  return () => phone?.removeEventListener('change', handler);
}

/** Does something by itself, once in a tab. */
export class OnceInTab {
  private after: number | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly store: Store,
    private readonly mark: string,
    private readonly act: () => void,
  ) {}

  /** When it is due, in milliseconds; null for not at all. The same wish again changes nothing. */
  plan(after: number | null, isNeeded = true): void {
    const due = after !== null && !this.store.get(this.mark) ? after : null;
    if (due === this.after) return;
    this.after = due;
    clearTimeout(this.timer);
    if (due === null || !isNeeded) return;
    this.timer = setTimeout(() => {
      this.settle();
      this.act();
    }, due);
  }

  /** It has happened, in one way or another. */
  settle(): void {
    this.store.set(this.mark, '1');
  }

  stop(): void {
    clearTimeout(this.timer);
    this.after = null;
  }
}
