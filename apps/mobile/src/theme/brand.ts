import type { Palette } from '.';

export interface Brand {
  background: string;
  text: string;
}

/** An organizer's colour with black or white text, whichever is easier to read on it. */
export function brandOf(brandColor: string | null | undefined, theme: Palette): Brand {
  if (!brandColor || !/^#[0-9a-f]{6}$/i.test(brandColor)) {
    return { background: theme.brand, text: theme.onBrand };
  }
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(brandColor.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  // 0.179 is where black and white have the same WCAG contrast.
  return { background: brandColor, text: luminance > 0.179 ? '#000000' : '#ffffff' };
}
