import { hues, theme } from '.';
import { brandOf, luminance } from './brand';

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('colours', () => {
  it.each(Object.entries(hues))('%s can be read on its strong and its soft surface', (_, hue) => {
    expect(contrast(hue.onSolid, hue.solid)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hue.ink, hue.soft)).toBeGreaterThanOrEqual(4.5);
  });

  it('text can be read on every surface it is used on', () => {
    for (const surface of [theme.canvas, theme.card, theme.fill]) {
      for (const text of [theme.text, theme.muted, theme.link, theme.danger]) {
        expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const tone of ['success', 'warning', 'info', 'danger'] as const) {
      expect(contrast(theme[tone], theme[`${tone}Fill`])).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(theme.onBrand, theme.brand)).toBeGreaterThanOrEqual(4.5);
  });

  it('any organizer colour gets text that can be read on it', () => {
    for (const color of ['#000000', '#ffffff', '#f2b705', '#0b6e4f', '#777777', '#ff0000']) {
      const { background, text } = brandOf(color, 'x');
      expect(contrast(background, text)).toBeGreaterThanOrEqual(4.5);
    }
    expect(brandOf('red; x', 'org/event')).toEqual(brandOf(null, 'org/event'));
  });
});
