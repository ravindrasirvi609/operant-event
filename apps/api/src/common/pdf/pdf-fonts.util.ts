/**
 * The fonts built into PDF know Western European letters only. Names here are
 * written in many scripts, and each of these fonts also has Latin letters.
 */
const INDIAN_SCRIPTS: Array<[script: RegExp, folder: string, name: string]> = [
  [/\p{Script=Bengali}/u, 'noto-sans-bengali', 'NotoSansBengali'],
  [/\p{Script=Gujarati}/u, 'noto-sans-gujarati', 'NotoSansGujarati'],
  [/\p{Script=Gurmukhi}/u, 'noto-sans-gurmukhi', 'NotoSansGurmukhi'],
  [/\p{Script=Kannada}/u, 'noto-sans-kannada', 'NotoSansKannada'],
  [/\p{Script=Malayalam}/u, 'noto-sans-malayalam', 'NotoSansMalayalam'],
  [/\p{Script=Oriya}/u, 'noto-sans-oriya', 'NotoSansOriya'],
  [/\p{Script=Tamil}/u, 'noto-sans-tamil', 'NotoSansTamil'],
  [/\p{Script=Telugu}/u, 'noto-sans-telugu', 'NotoSansTelugu'],
];

/** The font file to write a text with. Noto Sans covers Latin, Devanagari, Greek and Cyrillic. */
function fontFileFor(text: string, bold = false): string {
  const [, folder, name] = INDIAN_SCRIPTS.find(([script]) =>
    script.test(text),
  ) ?? [null, 'noto-sans', 'NotoSans'];
  const weight = bold ? '700Bold' : '400Regular';
  return require.resolve(
    `@expo-google-fonts/${folder}/${weight}/${name}_${weight}.ttf`,
  );
}

const WITHOUT_MARK_PLACEMENT = {
  mark: false,
  mkmk: false,
  abvm: false,
  blwm: false,
} as unknown as PDFKit.Mixins.OpenTypeFeatures[];

/**
 * Picks the font for a text and returns the options to write it with. The font
 * library fails on the placement of vowel signs in some Telugu and Gurmukhi
 * words; those are written with the signs at their standard place.
 */
export function useFontFor(
  doc: PDFKit.PDFDocument,
  text: string,
  bold = false,
): PDFKit.Mixins.TextOptions {
  doc.font(fontFileFor(text, bold));
  try {
    doc.widthOfString(text);
    return {};
  } catch {
    return { features: WITHOUT_MARK_PLACEMENT };
  }
}
