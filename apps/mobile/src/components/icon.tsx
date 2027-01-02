import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { View } from 'react-native';
import { hues, radius, useTheme, type Hue, type Palette } from '@/theme';

/** Apple's symbol, and the Material one for Android and the web. */
const symbol = <Apple extends string, Material extends string>(ios: Apple, material: Material) => ({
  ios,
  android: material,
  web: material,
});

const ICONS = {
  home: symbol('house', 'home'),
  search: symbol('magnifyingglass', 'search'),
  work: symbol('doc.text', 'description'),
  organize: symbol('square.grid.2x2', 'dashboard'),
  account: symbol('person.crop.circle', 'account_circle'),
  next: symbol('chevron.right', 'chevron_right'),
  check: symbol('checkmark', 'check'),
  close: symbol('xmark', 'close'),
  bell: symbol('bell', 'notifications'),
  calendar: symbol('calendar', 'calendar_today'),
  place: symbol('mappin.and.ellipse', 'location_on'),
  ticket: symbol('ticket', 'confirmation_number'),
  certificate: symbol('rosette', 'workspace_premium'),
  review: symbol('checklist', 'fact_check'),
  people: symbol('person.2', 'group'),
  payment: symbol('creditcard', 'payments'),
  programme: symbol('list.bullet.rectangle', 'event_note'),
  speaker: symbol('mic', 'mic'),
  scan: symbol('qrcode.viewfinder', 'qr_code_scanner'),
  offline: symbol('wifi.slash', 'wifi_off'),
  warning: symbol('exclamationmark.triangle', 'warning'),
  info: symbol('info.circle', 'info'),
  file: symbol('doc', 'draft'),
  add: symbol('plus', 'add'),
  mail: symbol('envelope', 'mail'),
  link: symbol('arrow.up.right.square', 'open_in_new'),
  flash: symbol('flashlight.on.fill', 'flashlight_on'),
  device: symbol('iphone', 'smartphone'),
} satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof ICONS;

/** One colour for one subject, everywhere in the app. */
const SUBJECT: Partial<Record<IconName, Hue>> = {
  search: 'coral',
  ticket: 'coral',
  place: 'coral',
  programme: 'violet',
  speaker: 'violet',
  review: 'pink',
  people: 'pink',
  mail: 'pink',
  certificate: 'sun',
  bell: 'sun',
  warning: 'sun',
  payment: 'mint',
  scan: 'mint',
  link: 'mint',
};
export const hueOf = (name: IconName): Hue => SUBJECT[name] ?? 'blue';

export function Icon({
  name,
  size = 20,
  color = 'muted',
  tint,
}: {
  name: IconName;
  size?: number;
  color?: keyof Palette;
  /** A colour from outside the theme, such as an organizer's. */
  tint?: string;
}) {
  const theme = useTheme();
  return <SymbolView name={ICONS[name]} size={size} tintColor={tint ?? theme[color]} />;
}

/** An icon on a soft patch of its subject's colour. */
export function IconTile({ name, size = 40 }: { name: IconName; size?: number }) {
  const { soft, ink } = hues[hueOf(name)];
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: size > 48 ? radius.lg : radius.sm,
        borderCurve: 'continuous',
        backgroundColor: soft,
      }}
    >
      <Icon name={name} size={size / 2} tint={ink} />
    </View>
  );
}
