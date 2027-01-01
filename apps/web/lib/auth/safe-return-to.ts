const PLACEHOLDER_ORIGIN = 'http://app.invalid';

/**
 * Returns the path to open after login, or null when the value is missing,
 * pointless, or would leave this app. Browsers read `/\host` and `/<tab>/host`
 * as another site, so the value is resolved like a browser would rather than
 * checked by prefix.
 */
export function safeReturnTo(value: string | null): string | null {
  if (!value?.startsWith('/')) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return null;
  }

  // `/.//host` resolves to the path `//host`, which is another site once it is
  // used as a link of its own.
  if (url.origin !== PLACEHOLDER_ORIGIN || url.pathname.startsWith('//')) {
    return null;
  }
  if (url.pathname === '/' || url.pathname === '/login') {
    return null;
  }

  return url.pathname + url.search + url.hash;
}
