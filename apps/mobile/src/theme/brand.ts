import { hues, HUES } from '.';
import { pick } from '@/lib/pattern';

export interface Brand {
  background: string;
  text: string;
}

const channels = (color: string) =>
  [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16)) as [number, number, number];

/** WCAG relative luminance: 0 is black, 1 is white. */
export function luminance(color: string): number {
  const [red, green, blue] = channels(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** An organizer's colour with the easier to read of black and white. Without one, `seed` picks a colour that stays. */
export function brandOf(brandColor: string | null | undefined, seed: string): Brand {
  if (!brandColor || !/^#[0-9a-f]{6}$/i.test(brandColor)) {
    const { solid, onSolid } = hues[pick(HUES, seed)];
    return { background: solid, text: onSolid };
  }
  // 0.179 is where black and white have the same WCAG contrast.
  return { background: brandColor, text: luminance(brandColor) > 0.179 ? '#000000' : '#ffffff' };
}

/** Colours for the shapes on a surface: white, and the three hues least like the surface. */
export function shapeColors(surface: string): string[] {
  const distance = (color: string) => {
    const [a, b] = [channels(surface), channels(color)];
    return a.reduce((sum, value, index) => sum + (value - b[index]) ** 2, 0);
  };
  const different = HUES.map((hue) => hues[hue].solid).sort((a, b) => distance(b) - distance(a));
  return ['#ffffff', ...different.slice(0, 3)];
}
