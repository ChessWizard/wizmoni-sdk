import type { Rgb } from '../widget/theme/colors';
import { contrast, resolveColor } from '../widget/theme/colors';

const COLORS = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|color|oklab|oklch|lab|lch)\([^()]*\)/gi;

function shareOf(color: string): number {
  const alpha = /(?:\/\s*|rgba\((?:[^,]+,){3}\s*)([\d.]+)(%?)\s*\)$/.exec(color);
  return alpha ? Number(alpha[1]) / (alpha[2] ? 100 : 1) : 1;
}

/** The colors a CSS value ends up with, as the browser works them out: one for a color, several for a gradient. */
function colorsOf(value: string, near: HTMLElement, under: Rgb): Rgb[] {
  const probe = document.createElement('i');
  probe.style.background = value;
  near.append(probe);
  const { backgroundImage, backgroundColor } = getComputedStyle(probe);
  probe.remove();
  const found = (backgroundImage && backgroundImage !== 'none' ? backgroundImage : backgroundColor).match(COLORS) ?? [];
  return found.flatMap((color) => {
    const plain = resolveColor(color, near);
    const share = shareOf(color);
    return plain && share > 0 ? [plain.map((part, index) => part * share + (under[index] as number) * (1 - share)) as unknown as Rgb] : [];
  });
}

export interface Pair {
  what: string;
  text: string;
  behind: string;
  least: number;
}

/** The pairs of text and background that are too close to each other to be read. Null when the page cannot tell its colors. */
export function hardToRead(frame: HTMLElement, pairs: readonly Pair[]): string[] | null {
  const valueOf = (token: string) => getComputedStyle(frame).getPropertyValue(`--${token}`).trim();
  const under = resolveColor(valueOf('background'), frame);
  if (!under) return null;
  return pairs.flatMap(({ what, text, behind, least }) => {
    const texts = colorsOf(valueOf(text), frame, under);
    const grounds = colorsOf(valueOf(behind), frame, under);
    if (!texts.length || !grounds.length) return [];
    const worst = Math.min(...texts.flatMap((one) => grounds.map((other) => contrast(one, other))));
    return worst < least - 0.05 ? [`${what} ${worst.toFixed(1)}`] : [];
  });
}
