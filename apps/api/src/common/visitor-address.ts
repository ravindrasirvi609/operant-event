import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Makes `request.ip` the visitor's address for requests from our website. On
 * Vercel those arrive with the website's own address, which would make all
 * visitors share one rate limit. The signature proves that the website sent
 * the header (apps/web/lib/api/visitor-headers.ts); otherwise it is ignored.
 */
export function visitorAddress(secret: string | undefined) {
  return (request: Request, _response: Response, next: NextFunction): void => {
    const address = request.header('x-visitor-address');
    const signature = request.header('x-visitor-signature');
    if (secret && address && signature) {
      const expected = createHmac('sha256', secret)
        .update(`visitor-address:${address}`)
        .digest();
      const given = Buffer.from(signature, 'hex');
      if (
        given.length === expected.length &&
        timingSafeEqual(given, expected)
      ) {
        Object.defineProperty(request, 'ip', {
          value: address,
          configurable: true,
        });
      }
    }
    next();
  };
}
