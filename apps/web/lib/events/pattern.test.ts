import { describe, expect, it } from 'vitest';
import { HUES, hueOf } from './brand';
import { pattern } from './pattern';

// What apps/mobile/src/lib/pattern.ts gives for the same seed. An event must look the same in both.
describe('event art', () => {
  it('has the shapes of the mobile app', () => {
    expect(pattern('apti/apticon', 3, 2, 4)).toEqual([
      { shape: 'leaf', turn: 2, color: 1 },
      { shape: 'quarter', turn: 3, color: 0 },
      { shape: null, turn: 1, color: 1 },
      { shape: 'ring', turn: 0, color: 0 },
      { shape: 'leaf', turn: 2, color: 3 },
      { shape: 'ring', turn: 2, color: 0 },
    ]);
  });

  it('has the colour of the mobile app', () => {
    expect(hueOf('apti/apticon')).toBe(HUES.sun);
  });
});
