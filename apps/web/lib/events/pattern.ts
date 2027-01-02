/** Same as apps/mobile/src/lib/pattern.ts: an event has the same shapes on the web and in the app. */
export const SHAPES = ['quarter', 'half', 'circle', 'ring', 'leaf', 'bars'] as const;

export interface Cell {
  shape: (typeof SHAPES)[number] | null;
  /** Quarter turns. */
  turn: number;
  /** Which of the colours. */
  color: number;
}

/** FNV-1a: a number that depends on every letter. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193);
  }
  // The last letters alone hardly reach the high bits, which choose first.
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  return (value ^ (value >>> 13)) >>> 0;
}

/** Always the same choice for the same seed. */
export const pick = <T>(options: readonly T[], seed: string): T => options[hash(seed) % options.length];

/** A grid of shapes that is always the same for the same seed. Neighbours never share a colour. */
export function pattern(seed: string, columns: number, rows: number, colors: number): Cell[] {
  const cells: Cell[] = [];
  for (let index = 0; index < columns * rows; index++) {
    const roll = (what: string, sides: number) => hash(`${what}${index}:${seed}`) % sides;
    const left = index % columns > 0 ? cells[index - 1].color : -1;
    const above = index >= columns ? cells[index - columns].color : -1;
    const free = Array.from({ length: colors }, (_, color) => color).filter(
      (color) => color !== left && color !== above,
    );
    cells.push({
      // Some air, so that the surface stays the main colour.
      shape: roll('gap', 6) === 0 ? null : SHAPES[roll('shape', SHAPES.length)],
      turn: roll('turn', 4),
      color: free[roll('color', free.length)],
    });
  }
  return cells;
}
