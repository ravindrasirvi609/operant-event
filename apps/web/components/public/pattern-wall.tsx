'use client';

import { useState, type CSSProperties } from 'react';
import { EventArt, Shape, type EventArtProps } from '@/components/events/event-art';
import type { Cell } from '@/lib/events/pattern';

/** Event art whose tiles turn under the pointer, and all together while `busy`. Decoration only. */
export function PatternWall({ busy, ...art }: EventArtProps & { busy?: boolean }) {
  return (
    <EventArt
      {...art}
      renderTile={(cell, fill, style) => <Tile cell={cell} fill={fill} style={style} busy={busy} />}
    />
  );
}

function Tile({ cell, fill, style, busy }: { cell: Cell; fill: string; style: CSSProperties; busy?: boolean }) {
  const [turns, setTurns] = useState(0);
  return (
    <g className="tile" style={style} data-busy={busy || undefined} onPointerEnter={() => setTurns(turns + 1)}>
      <g className="tile-shape" style={{ rotate: `${(cell.turn + turns) * 90}deg` }}>
        {/* Gives every tile the same box, so that it turns around its middle. */}
        <rect width={60} height={60} fill="transparent" />
        <Shape shape={cell.shape} fill={fill} />
      </g>
    </g>
  );
}
