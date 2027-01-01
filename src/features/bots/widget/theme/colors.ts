export type Rgb = readonly [number, number, number];

export function rgbOf(hex: string): Rgb | null {
  const digits = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!digits) return null;
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export const hexOf = (color: Rgb) => `#${color.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

function light(color: Rgb): number {
  const [red, green, blue] = color.map((part) => {
    const share = part / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** How well two colors can be told apart, from 1 (not at all) to 21 (black on white). */
export function contrast(one: Rgb, other: Rgb): number {
  const [low, high] = [light(one), light(other)].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

export function mix(one: Rgb, other: Rgb, share: number): Rgb {
  return one.map((part, index) => part + ((other[index] as number) - part) * share) as unknown as Rgb;
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [17, 17, 17];

/** Black or white, whichever reads better on a color. */
export function inkOn(color: Rgb): Rgb {
  return contrast(color, WHITE) >= contrast(color, BLACK) ? WHITE : BLACK;
}

/** The color itself where it can be read on the background, otherwise the nearest one that can. */
export function readable(color: Rgb, background: Rgb, least = 4.5): Rgb {
  const towards = light(background) > 0.18 ? BLACK : WHITE;
  for (let share = 0; share < 1; share += 0.08) {
    const next = mix(color, towards, share);
    if (contrast(next, background) >= least) return next;
  }
  return towards;
}

/** Any color of CSS as red, green and blue. The browser works it out, also for `oklch(…)`, `var(--brand)` and, with a scheme, `light-dark(…)`. */
export function resolveColor(value: string, near: HTMLElement | ShadowRoot, scheme?: 'light' | 'dark'): Rgb | null {
  const known = rgbOf(value);
  if (known) return known;
  const probe = document.createElement('i');
  probe.style.color = value;
  if (!probe.style.color) return null;
  if (scheme) probe.style.colorScheme = scheme;
  near.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  if (!computed) return null;
  const plain = /^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(computed);
  if (plain) return [Number(plain[1]), Number(plain[2]), Number(plain[3])];
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext('2d');
    if (!paint) return null;
    paint.fillStyle = computed;
    paint.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = paint.getImageData(0, 0, 1, 1).data;
    return [red, green, blue];
  } catch {
    return null;
  }
}
