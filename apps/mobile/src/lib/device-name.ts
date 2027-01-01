const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|CFNetwork|Darwin/, 'iPhone or iPad'],
  [/Android|okhttp/, 'Android phone'],
  [/Windows/, 'Windows computer'],
  [/Macintosh|Mac OS X/, 'Mac'],
  [/Linux|CrOS/, 'Linux computer'],
];

/** A device in words, from what it told the server about itself. */
export const deviceName = (userAgent: string | null) =>
  SYSTEMS.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1] ?? 'Unknown device';
