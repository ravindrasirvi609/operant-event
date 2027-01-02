import { pick } from './pattern';

/** Inline colours for a brand, with black or white text, whichever is easier to read. */
export function brandStyle(brandColor: string | null) {
  if (!brandColor) {
    return undefined;
  }
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(brandColor.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  // 0.179 is where black and white have the same WCAG contrast.
  return { backgroundColor: brandColor, color: luminance > 0.179 ? '#000000' : '#ffffff' };
}

/** Websites may be saved without a scheme. Anything that is not http(s) becomes a harmless dead link. */
export function externalHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

/** "1 March 2027 – 2 March 2027". The days are saved as midnight UTC, wherever the event is. */
export function formatEventDates({ startDate, endDate }: { startDate: string; endDate: string }) {
  const format = (date: string) =>
    new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const [start, end] = [format(startDate), format(endDate)];
  return start === end ? start : `${start} – ${end}`;
}

/** The colours of apps/mobile/src/theme: a strong surface with its text, and a soft surface with its text. */
export const HUES = {
  blue: { solid: '#1e54e4', onSolid: '#ffffff', soft: '#e0e8ff', ink: '#1a46c2' },
  coral: { solid: '#ff6a48', onSolid: '#2b0a00', soft: '#ffe7e0', ink: '#a82f10' },
  sun: { solid: '#ffc42e', onSolid: '#2e1f00', soft: '#fff1c9', ink: '#7a5200' },
  mint: { solid: '#1cc28e', onSolid: '#00261a', soft: '#d9f7ec', ink: '#04694b' },
  violet: { solid: '#6d4cf2', onSolid: '#ffffff', soft: '#ece7ff', ink: '#5433d1' },
  pink: { solid: '#f2579a', onSolid: '#33001a', soft: '#ffe3ef', ink: '#a81a5a' },
} as const;
export type Hue = keyof typeof HUES;
const HUE_NAMES = Object.keys(HUES) as Hue[];

/** Always the same hue for the same text. */
export const hueOf = (seed: string) => HUES[pick(HUE_NAMES, seed)];

/** An organization's colour and its text. Without one, `seed` picks a colour that stays. */
export function surfaceOf(brandColor: string | null, seed: string): { backgroundColor: string; color: string } {
  const { solid, onSolid } = hueOf(seed);
  return brandStyle(brandColor) ?? { backgroundColor: solid, color: onSolid };
}

/** Colours for the shapes on a surface: white, and the three hues least like the surface. */
export function shapeColors(surface: string): string[] {
  const channels = (color: string) => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  const distance = (color: string) => {
    const other = channels(color);
    return channels(surface).reduce((sum, value, index) => sum + (value - other[index]) ** 2, 0);
  };
  const different = HUE_NAMES.map((hue) => HUES[hue].solid).sort((a, b) => distance(b) - distance(a));
  return ['#ffffff', ...different.slice(0, 3)];
}

interface EventTime {
  startDate: string;
  endDate: string;
  timezone: string;
}

/** Calendar days from today, where the event is, until `date`, a day saved as midnight UTC. Negative when it has passed. */
function daysUntil(date: string, timeZone: string, now: Date): number {
  // Swedish writes dates the ISO way, which Date.parse reads as midnight UTC.
  const today = Date.parse(now.toLocaleDateString('sv-SE', { timeZone }));
  return Math.round((Date.parse(date) - today) / 86_400_000);
}

/** The last day itself still counts. */
export const isOver = ({ endDate, timezone }: EventTime, now = new Date()) => daysUntil(endDate, timezone, now) < 0;

/** "Starts in 12 days" */
export function formatCountdown(event: EventTime, now = new Date()): string {
  const wait = daysUntil(event.startDate, event.timezone, now);
  if (wait > 1) return `Starts in ${wait} days`;
  if (wait === 1) return 'Starts tomorrow';
  return isOver(event, now) ? 'This event is over' : 'Happening now';
}
