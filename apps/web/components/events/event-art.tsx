import type { CSSProperties } from 'react';
import { shapeColors } from '@/lib/events/brand';
import { pattern, type Cell } from '@/lib/events/pattern';
import { cn } from '@/lib/utils';

const SIZE = 60;
const HALF = SIZE / 2;

const PATHS = {
  quarter: `M0 0H${SIZE}A${SIZE} ${SIZE} 0 0 1 0 ${SIZE}Z`,
  half: `M0 ${HALF}A${HALF} ${HALF} 0 0 1 ${SIZE} ${HALF}Z`,
  leaf: `M0 0H${HALF}A${HALF} ${HALF} 0 0 1 ${SIZE} ${HALF}V${SIZE}H${HALF}A${HALF} ${HALF} 0 0 1 0 ${HALF}Z`,
};

/** One shape in a square of 60 by 60. */
export function Shape({ shape, fill }: { shape: Cell['shape']; fill: string }) {
  switch (shape) {
    case 'circle':
      return <circle cx={HALF} cy={HALF} r={HALF} fill={fill} />;
    case 'ring':
      return <circle cx={HALF} cy={HALF} r={HALF - 6} fill="none" stroke={fill} strokeWidth={12} />;
    case 'bars':
      return <path d={`M0 0h12v${SIZE}h-12ZM24 0h12v${SIZE}h-12ZM48 0h12v${SIZE}h-12Z`} fill={fill} />;
    case null:
      return null;
    default:
      return <path d={PATHS[shape]} fill={fill} />;
  }
}

export interface EventArtProps {
  seed: string;
  /** The surface the shapes lie on. */
  color: string;
  columns?: number;
  rows?: number;
  className?: string;
}

/** Shapes that belong to one event, the same as in the mobile app. Fills its box, which needs a height of its own, and cuts off what does not fit. */
export function EventArt({
  seed,
  color,
  columns = 6,
  rows = 2,
  className,
  renderTile = (cell, fill) => (
    <g transform={`rotate(${cell.turn * 90} ${HALF} ${HALF})`}>
      <Shape shape={cell.shape} fill={fill} />
    </g>
  ),
}: EventArtProps & { renderTile?: (cell: Cell, fill: string, style: CSSProperties) => React.ReactNode }) {
  const colors = shapeColors(color);
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${columns * SIZE} ${rows * SIZE}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('block size-full', className)}
      style={{ backgroundColor: color }}
    >
      {pattern(seed, columns, rows, colors.length).map((cell, index) => {
        const [column, row] = [index % columns, Math.floor(index / columns)];
        const delay = { '--delay': `${(column + row) * 45}ms` } as CSSProperties;
        return (
          <g key={index} transform={`translate(${column * SIZE} ${row * SIZE})`}>
            {renderTile(cell, colors[cell.color], delay)}
          </g>
        );
      })}
    </svg>
  );
}
