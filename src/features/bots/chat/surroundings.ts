/** What the chat needs from the page it is on. Everything here also works where there is no page. */

export interface Store {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

function areaOf(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    const area = globalThis[kind] as Storage | undefined;
    if (!area) return null;
    area.getItem('wizmoni');
    return area;
  } catch {
    return null;
  }
}

/** The browser's own storage, or the memory of this page where the browser does not allow it. */
export function storeOf(kind: 'localStorage' | 'sessionStorage'): Store {
  const kept = new Map<string, string>();
  return {
    get: (key) => {
      try {
        return areaOf(kind)?.getItem(key) ?? kept.get(key) ?? null;
      } catch {
        return kept.get(key) ?? null;
      }
    },
    set: (key, value) => {
      kept.set(key, value);
      try {
        areaOf(kind)?.setItem(key, value);
      } catch {
        return;
      }
    },
    remove: (key) => {
      kept.delete(key);
      try {
        areaOf(kind)?.removeItem(key);
      } catch {
        return;
      }
    },
  };
}

export function readJson<T>(store: Store, key: string): Partial<T> | null {
  try {
    const value = JSON.parse(store.get(key) ?? 'null') as unknown;
    return value && typeof value === 'object' ? (value) : null;
  } catch {
    return null;
  }
}

export interface PageFacts {
  url: string;
  title: string;
}

/** The page the person is on, without its query string: those often carry names, searches and tokens. */
export function currentPage(): PageFacts | undefined {
  if (typeof location === 'undefined' || typeof document === 'undefined' || !/^https?:$/.test(location.protocol)) return undefined;
  return { url: `${location.origin}${location.pathname}`.slice(0, 2_000), title: document.title.slice(0, 300) };
}

export function pageLanguage(): string {
  const written = typeof document === 'undefined' ? '' : document.documentElement.lang;
  return written || (typeof navigator === 'undefined' ? '' : navigator.language) || '';
}

export function isPageVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function listen(target: EventTarget | undefined, type: string, handler: () => void): () => void {
  target?.addEventListener(type, handler);
  return () => target?.removeEventListener(type, handler);
}

export function onPageVisible(handler: () => void): () => void {
  return listen(typeof document === 'undefined' ? undefined : document, 'visibilitychange', handler);
}

/** Calls back when it is worth trying the network again: the device is online, or the page is looked at again. */
export function onAwake(handler: () => void): () => void {
  const online = listen(typeof window === 'undefined' ? undefined : window, 'online', handler);
  const visible = onPageVisible(() => {
    if (isPageVisible()) handler();
  });
  return () => {
    online();
    visible();
  };
}
