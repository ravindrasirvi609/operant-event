import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { pattern, type Cell } from '@/lib/pattern';
import { shapeColors } from '@/theme/brand';

const SIZE = 60;
const HALF = SIZE / 2;

/** Shapes that belong to one event, so people know it again in a list, on its page and on the ticket. */
export function EventArt({
  seed,
  color,
  columns = 6,
  rows = 2,
}: {
  seed: string;
  /** The surface the shapes lie on. */
  color: string;
  columns?: number;
  rows?: number;
}) {
  const colors = shapeColors(color);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width: '100%', aspectRatio: columns / rows, backgroundColor: color, overflow: 'hidden' }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${columns * SIZE} ${rows * SIZE}`}>
        {pattern(seed, columns, rows, colors.length).map((cell, index) => (
          <G key={index} x={(index % columns) * SIZE} y={Math.floor(index / columns) * SIZE}>
            <Shape cell={cell} fill={colors[cell.color]} />
          </G>
        ))}
      </Svg>
    </View>
  );
}

function Shape({ cell: { shape, turn }, fill }: { cell: Cell; fill: string }) {
  switch (shape) {
    case 'circle':
      return <Circle cx={HALF} cy={HALF} r={HALF} fill={fill} />;
    case 'ring':
      return <Circle cx={HALF} cy={HALF} r={HALF - 8} fill="none" stroke={fill} strokeWidth={12} />;
    case 'bars':
      return (
        <G rotation={turn * 90} origin={`${HALF}, ${HALF}`}>
          {[0, 24, 48].map((x) => (
            <Rect key={x} x={x} width={12} height={SIZE} fill={fill} />
          ))}
        </G>
      );
    case 'quarter':
    case 'half':
    case 'leaf':
      return <Path d={PATHS[shape]} fill={fill} rotation={turn * 90} origin={`${HALF}, ${HALF}`} />;
    default:
      return null;
  }
}

const PATHS = {
  quarter: `M0 0H${SIZE}A${SIZE} ${SIZE} 0 0 1 0 ${SIZE}Z`,
  half: `M0 ${HALF}A${HALF} ${HALF} 0 0 1 ${SIZE} ${HALF}Z`,
  leaf: `M0 0H${HALF}A${HALF} ${HALF} 0 0 1 ${SIZE} ${HALF}V${SIZE}H${HALF}A${HALF} ${HALF} 0 0 1 0 ${HALF}Z`,
};
