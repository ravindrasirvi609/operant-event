import { useColorScheme, type TextStyle } from 'react-native';

/** The website's colours (apps/web/app/globals.css) as hex, which is what React Native reads. */
const light = {
  background: '#ffffff',
  /** Behind grouped rows. */
  canvas: '#f5f5f5',
  card: '#ffffff',
  text: '#0a0a0a',
  muted: '#636363',
  border: '#e5e5e5',
  fill: '#f0f0f0',
  brand: '#1e54e4',
  onBrand: '#ffffff',
  /** The brand colour where it is text or an icon. */
  link: '#1e54e4',
  success: '#036a34',
  warning: '#8a5100',
  info: '#1a51bd',
  danger: '#c50514',
  successFill: '#e6f4ea',
  warningFill: '#fdf1dc',
  infoFill: '#e8eefc',
  dangerFill: '#fdeaea',
};
export type Palette = typeof light;

const dark: Palette = {
  background: '#0a0a0a',
  canvas: '#0a0a0a',
  card: '#171717',
  text: '#fafafa',
  muted: '#a1a1a1',
  border: '#2c2c2c',
  fill: '#262626',
  brand: '#2e64ea',
  onBrand: '#ffffff',
  link: '#8fb2ff',
  success: '#62d286',
  warning: '#f3b94c',
  info: '#87b1fd',
  danger: '#ff6468',
  successFill: '#12291a',
  warningFill: '#2e2410',
  infoFill: '#162138',
  dangerFill: '#341717',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 20, full: 999 } as const;

export const type = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const satisfies Record<string, TextStyle>;

export const isDark = (scheme: string | null | undefined) => scheme === 'dark';

export function useTheme(): Palette {
  return isDark(useColorScheme()) ? dark : light;
}

export const palettes = { light, dark };
