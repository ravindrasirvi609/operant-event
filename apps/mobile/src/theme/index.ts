import type { TextStyle } from 'react-native';

/** Light on purpose: the app looks the same on a phone in dark mode. */
export const theme = {
  background: '#ffffff',
  /** Behind everything. */
  canvas: '#f3f5fe',
  card: '#ffffff',
  text: '#14163a',
  muted: '#5a5e80',
  border: '#dde2f4',
  fill: '#e9edfc',
  brand: '#1e54e4',
  onBrand: '#ffffff',
  /** The brand colour where it is text or an icon. */
  link: '#1a4bd0',
  success: '#04694b',
  warning: '#7a5200',
  info: '#1a46c2',
  danger: '#b3122a',
  successFill: '#d9f7ec',
  warningFill: '#fff1c9',
  infoFill: '#e0e8ff',
  dangerFill: '#ffe3e6',
};
export type Palette = typeof theme;

export const useTheme = (): Palette => theme;

/** Each colour as a strong surface with its text, and as a soft surface with its text. */
export const hues = {
  blue: { solid: '#1e54e4', onSolid: '#ffffff', soft: '#e0e8ff', ink: '#1a46c2' },
  coral: { solid: '#ff6a48', onSolid: '#2b0a00', soft: '#ffe7e0', ink: '#a82f10' },
  sun: { solid: '#ffc42e', onSolid: '#2e1f00', soft: '#fff1c9', ink: '#7a5200' },
  mint: { solid: '#1cc28e', onSolid: '#00261a', soft: '#d9f7ec', ink: '#04694b' },
  violet: { solid: '#6d4cf2', onSolid: '#ffffff', soft: '#ece7ff', ink: '#5433d1' },
  pink: { solid: '#f2579a', onSolid: '#33001a', soft: '#ffe3ef', ink: '#a81a5a' },
} as const;
export type Hue = keyof typeof hues;
export const HUES = Object.keys(hues) as Hue[];

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 12, md: 16, lg: 24, full: 999 } as const;

export const fonts = {
  bold: 'BricolageGrotesque_700Bold',
  semibold: 'BricolageGrotesque_600SemiBold',
} as const;

// The font file carries the weight. A fontWeight beside it makes Android fall back to its own font.
export const type = {
  display: { fontSize: 31, lineHeight: 35, fontFamily: fonts.bold, letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 27, fontFamily: fonts.bold, letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semibold },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const satisfies Record<string, TextStyle>;
