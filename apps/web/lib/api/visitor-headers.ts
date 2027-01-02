import { createHmac } from 'node:crypto';

const VISITOR_HEADERS = ['x-forwarded-for', 'user-agent'];

/**
 * Who is calling, copied from the browser's request. Without these the API
 * sees only this web server: it limits attempts per address, and names the
 * device in the list of sessions and in the audit log.
 */
export function visitorHeaders(browserHeaders: Headers): Record<string, string> {
  return {
    ...Object.fromEntries(
      VISITOR_HEADERS.flatMap((name) => {
        const value = browserHeaders.get(name);
        return value ? [[name, value]] : [];
      }),
    ),
    ...signedAddress(browserHeaders),
  };
}

/**
 * Vercel puts this server's own address in `x-forwarded-for` on the way to the
 * API, so the visitor's travels in a header of our own. The signature shows
 * the API that it comes from here (apps/api/src/common/visitor-address.ts).
 */
function signedAddress(browserHeaders: Headers): Record<string, string> {
  const secret = process.env.CRON_SECRET;
  // The last one is the address that Vercel saw; the browser can make up the others.
  const address = browserHeaders.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (!secret || !address) {
    return {};
  }
  return {
    'x-visitor-address': address,
    'x-visitor-signature': createHmac('sha256', secret).update(`visitor-address:${address}`).digest('hex'),
  };
}
