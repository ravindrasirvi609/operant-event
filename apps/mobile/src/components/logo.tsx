import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fonts, spacing } from '@/theme';
import { Text } from './text';

const NAVY = '#004a94';
const SKY = '#2b8fd6';
const LEAF = '#7bc900';
const GREEN = '#14863a';

/** The mark and the name, in the colours of the Operant Pharmacy Federation. */
export function Logo() {
  return (
    <View
      accessible
      role="img"
      accessibilityLabel="Operant Event"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
    >
      <Svg width={44} height={44} viewBox="0 0 512 512">
        <Path
          fill={NAVY}
          fillRule="evenodd"
          d="M48 232C48 157.9 81.7 107.2 145 90.2V115A23 23 0 0 0 191 115V84.1C192.7 84 194.3 84 196 84H316C317.7 84 319.3 84 321 84.1V115A23 23 0 0 0 367 115V90.2C430.3 107.2 464 157.9 464 232V312C464 412 408 468 312 468H200C104 468 48 412 48 312ZM88 198V312C88 388 126 428 200 428H312C386 428 424 388 424 312V198Z"
        />
        <Path
          fill={SKY}
          d="M156 57a12 12 0 0 1 24 0v58a12 12 0 0 1-24 0ZM332 57a12 12 0 0 1 24 0v58a12 12 0 0 1-24 0Z"
        />
        <Path
          fill="none"
          stroke={LEAF}
          strokeWidth={10}
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M248.8 325.4C256.8 347.9 263.4 371.6 266 398C269.3 373 275.2 354.5 284.5 338.6"
        />
        <Path
          fill={LEAF}
          d="M152.5 223.8C144.6 296.4 180.2 332 252.8 332C251.5 276.6 214.5 237 152.5 223.8ZM347.8 274C351.8 320.2 325.4 342.6 281.8 341.3C285.8 305.6 308.2 284.5 347.8 274Z"
        />
        <Path
          fill={GREEN}
          d="M160.4 225.1C233 229.1 275.2 266 267.3 328.1C259.4 276.6 225.1 241 160.4 225.1ZM343.9 272.6C299 272.6 271.3 296.4 279.2 338.6C287.1 305.6 306.9 285.8 343.9 272.6Z"
        />
      </Svg>
      <Text style={{ flexShrink: 1, color: NAVY, fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 }}>
        Operant <Text style={{ color: GREEN, fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 }}>Event</Text>
      </Text>
    </View>
  );
}
