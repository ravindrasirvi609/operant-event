const VISITOR_HEADERS = ['x-forwarded-for', 'user-agent'];

/**
 * Who is calling, copied from the browser's request. Without these the API
 * sees only this web server: it limits attempts per address, and names the
 * device in the list of sessions and in the audit log.
 */
export function visitorHeaders(browserHeaders: Headers): Record<string, string> {
  return Object.fromEntries(
    VISITOR_HEADERS.flatMap((name) => {
      const value = browserHeaders.get(name);
      return value ? [[name, value]] : [];
    }),
  );
}
