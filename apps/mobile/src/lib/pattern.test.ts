import { pattern, pick } from './pattern';

describe('pattern', () => {
  it('belongs to its event: the same every time, and different from the next one', () => {
    expect(pattern('isc/cardiocon', 6, 2, 4)).toEqual(pattern('isc/cardiocon', 6, 2, 4));
    expect(pattern('isc/cardiocon', 6, 2, 4)).not.toEqual(pattern('isc/cardiocom', 6, 2, 4));
  });

  it('never puts the same colour side by side or on top of itself', () => {
    for (const seed of ['a', 'b', 'c', 'annual meeting', 'अभ्यास']) {
      const cells = pattern(seed, 6, 3, 4);
      cells.forEach(({ color }, index) => {
        if (index % 6 > 0) expect(color).not.toBe(cells[index - 1].color);
        if (index >= 6) expect(color).not.toBe(cells[index - 6].color);
      });
    }
  });

  it('uses every option for a handful of names', () => {
    const names = Array.from({ length: 60 }, (_, index) => `org/event-${index}`);
    expect(new Set(names.map((name) => pick(['a', 'b', 'c', 'd', 'e', 'f'], name))).size).toBe(6);
  });
});
