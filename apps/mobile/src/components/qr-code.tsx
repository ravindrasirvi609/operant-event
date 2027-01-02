import createQrCode from 'qrcode-generator';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const QUIET_ZONE = 4;

/** Always black on white: a dark-mode code is one that many scanners cannot read. */
export function QrCode({ value, size, label }: { value: string; size: number; label: string }) {
  const { path, count } = useMemo(() => {
    const code = createQrCode(0, 'M');
    code.addData(value);
    code.make();
    const modules = code.getModuleCount();
    let squares = '';
    for (let row = 0; row < modules; row++) {
      for (let column = 0; column < modules; column++) {
        if (code.isDark(row, column)) {
          squares += `M${column} ${row}h1v1h-1z`;
        }
      }
    }
    return { path: squares, count: modules };
  }, [value]);
  const box = count + QUIET_ZONE * 2;
  return (
    <View accessible role="img" accessibilityLabel={label} style={{ backgroundColor: '#ffffff' }}>
      <Svg width={size} height={size} viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${box} ${box}`}>
        <Path d={path} fill="#000000" />
      </Svg>
    </View>
  );
}
