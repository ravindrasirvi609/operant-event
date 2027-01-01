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

/** "1 March 2027 – 2 March 2027", in the event's own time zone. */
export function formatEventDates({ startDate, endDate, timezone }: { startDate: string; endDate: string; timezone: string }) {
  const format = (date: string) =>
    new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: timezone });
  const [start, end] = [format(startDate), format(endDate)];
  return start === end ? start : `${start} – ${end}`;
}
