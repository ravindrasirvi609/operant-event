interface FontFiles {
  regular: string;
  bold: string;
}

/**
 * The fonts built into PDF know Western European letters only. Names here are
 * written in many scripts, and each of these fonts also has Latin letters.
 *
 * Each path is written out, because Vercel only uploads files it can find in
 * the code.
 */
const INDIAN_SCRIPTS: Array<{ script: RegExp } & FontFiles> = [
  {
    script: /\p{Script=Bengali}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-bengali/400Regular/NotoSansBengali_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-bengali/700Bold/NotoSansBengali_700Bold.ttf'),
  },
  {
    script: /\p{Script=Gujarati}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-gujarati/400Regular/NotoSansGujarati_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-gujarati/700Bold/NotoSansGujarati_700Bold.ttf'),
  },
  {
    script: /\p{Script=Gurmukhi}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-gurmukhi/400Regular/NotoSansGurmukhi_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-gurmukhi/700Bold/NotoSansGurmukhi_700Bold.ttf'),
  },
  {
    script: /\p{Script=Kannada}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-kannada/400Regular/NotoSansKannada_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-kannada/700Bold/NotoSansKannada_700Bold.ttf'),
  },
  {
    script: /\p{Script=Malayalam}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-malayalam/400Regular/NotoSansMalayalam_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-malayalam/700Bold/NotoSansMalayalam_700Bold.ttf'),
  },
  {
    script: /\p{Script=Oriya}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-oriya/400Regular/NotoSansOriya_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-oriya/700Bold/NotoSansOriya_700Bold.ttf'),
  },
  {
    script: /\p{Script=Tamil}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-tamil/400Regular/NotoSansTamil_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-tamil/700Bold/NotoSansTamil_700Bold.ttf'),
  },
  {
    script: /\p{Script=Telugu}/u,
    regular:
      require.resolve('@expo-google-fonts/noto-sans-telugu/400Regular/NotoSansTelugu_400Regular.ttf'),
    bold: require.resolve('@expo-google-fonts/noto-sans-telugu/700Bold/NotoSansTelugu_700Bold.ttf'),
  },
];

const NOTO_SANS: FontFiles = {
  regular:
    require.resolve('@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf'),
  bold: require.resolve('@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf'),
};

/** The font file to write a text with. Noto Sans covers Latin, Devanagari, Greek and Cyrillic. */
function fontFileFor(text: string, bold = false): string {
  const font =
    INDIAN_SCRIPTS.find(({ script }) => script.test(text)) ?? NOTO_SANS;
  return bold ? font.bold : font.regular;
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
