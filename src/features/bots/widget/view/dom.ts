type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | null | undefined | ((event: never) => void)>;

function set(element: Element, props: Props): void {
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === 'function') element.addEventListener(name.slice(2).toLowerCase(), value as EventListener);
    else element.setAttribute(name, value === true ? '' : String(value));
  }
}

/** Makes an element. Names starting with `on` are listeners; everything else becomes an attribute. Text is always text, never HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  set(element, props);
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

const SVG = 'http://www.w3.org/2000/svg';

const ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  down: 'M6 9.5l6 6 6-6',
  send: 'M12 19V5.5M6 11l6-6 6 6',
  attach: 'M20 11.5l-7.8 7.8a5 5 0 01-7.1-7.1l8.2-8.2a3.4 3.4 0 014.8 4.8l-8.2 8.1a1.7 1.7 0 01-2.4-2.4l7.4-7.3',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  plus: 'M12 5.5v13M5.5 12h13',
  history: 'M4 12a8 8 0 108-8 8.4 8.4 0 00-6 2.6L4 8.5M4 4v4.5h4.5M12 8v4.4l3 1.8',
  back: 'M14.5 6l-6 6 6 6',
  person: 'M12 12.2a4 4 0 100-8 4 4 0 000 8zM4.8 20c.6-3.6 3.5-5.6 7.2-5.6s6.6 2 7.2 5.6',
  finish: 'M5 12.6l4.6 4.6L19.4 7.4',
  larger: 'M14 4.5h5.5V10M10 19.5H4.5V14M19 5l-5.8 5.8M5 19l5.8-5.8',
  smaller: 'M19.5 10H14V4.5M4.5 14H10v5.5M14.5 9.5L20 4M9.5 14.5L4 20',
  good: 'M7.5 11v8.5M7.5 11l4-7a2.3 2.3 0 012.3 2.7L13.2 10h5a2 2 0 012 2.4l-1.2 5.6a2 2 0 01-2 1.5H4.5V11h3',
  bad: 'M16.5 13V4.5M16.5 13l-4 7a2.3 2.3 0 01-2.3-2.7l.6-3.3h-5a2 2 0 01-2-2.4l1.2-5.6a2 2 0 012-1.5h12.5V13h-3',
  copy: 'M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9',
  file: 'M6.5 3.5h7l4.5 4.5v12.5h-11.5zM13.5 3.5V8H18',
  reset: 'M4.5 5v5h5M5.2 14.5a7.4 7.4 0 101.3-7.3L4.5 10',
  chat: 'M4 12a7.8 7.8 0 018-7.5 7.8 7.8 0 018 7.5 7.8 7.8 0 01-8 7.5c-1.2 0-2.4-.2-3.4-.7L4.5 20l1.1-3.5A7.2 7.2 0 014 12z',
  quote: 'M10 7.5c-3 .5-4.5 2.5-4.5 5.5v3.5H10V12H7.5M18.5 7.5c-3 .5-4.5 2.5-4.5 5.5v3.5h4.5V12H16',
  arrow: 'M5.5 12h13M13 6.5l5.5 5.5-5.5 5.5',
} as const;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

export function iconButton(name: IconName, label: string, onclick: (event: MouseEvent) => void, props: Props = {}): HTMLButtonElement {
  return h('button', { type: 'button', class: 'icon-button', 'aria-label': label, title: label, onclick, ...props }, icon(name));
}

/** Writes an attribute only when it changes, so that nothing is painted twice. */
export function put(element: Element, name: string, value: string | boolean | null): void {
  const next = value === true ? '' : value === false ? null : value;
  if (next === null) {
    if (element.hasAttribute(name)) element.removeAttribute(name);
  } else if (element.getAttribute(name) !== next) element.setAttribute(name, next);
}

export function putText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** Brings the children into this order and leaves alone what is already in its place. */
export function arrange(parent: Element, children: readonly Element[]): void {
  children.forEach((child, index) => {
    if (parent.children[index] !== child) parent.insertBefore(child, parent.children[index] ?? null);
  });
  while (parent.children.length > children.length) parent.lastElementChild?.remove();
}

/** The element that has the focus, also inside other shadow trees. */
export function focused(root: ShadowRoot | Document): Element | null {
  let active = root.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/** In a frame the chat leaves the keyboard alone while somebody writes in the page around it. */
export function mayFocus(): boolean {
  return window.parent === window || document.hasFocus();
}

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Runs before the next picture is drawn, or a moment later where none is: in a hidden page or a covered window. */
export function nextFrame(work: () => void): () => void {
  let picture = 0;
  const stop = () => {
    cancelAnimationFrame(picture);
    clearTimeout(timer);
  };
  const run = () => {
    stop();
    work();
  };
  const timer = setTimeout(run, document.visibilityState === 'hidden' ? 0 : 200);
  picture = requestAnimationFrame(run);
  return stop;
}
