import { afterEach, describe, expect, it, vi } from 'vitest';
import { visitorHeaders } from './visitor-headers';

describe('visitorHeaders', () => {
  afterEach(() => vi.unstubAllEnvs());

  it("signs the visitor's address the way the API checks it", () => {
    vi.stubEnv('CRON_SECRET', 'test-secret-0123456789');
    expect(visitorHeaders(new Headers({ 'x-forwarded-for': '203.0.113.7' }))).toEqual({
      'x-forwarded-for': '203.0.113.7',
      'x-visitor-address': '203.0.113.7',
      // The same value is in apps/api/src/common/visitor-address.spec.ts.
      'x-visitor-signature': 'b163a39799b71f880f7b29b3ea4a18cfa1372b76bb0ffbfc0b067ec7163066f5',
    });
  });

  it('does not sign an address that the browser made up', () => {
    vi.stubEnv('CRON_SECRET', 'test-secret-0123456789');
    const headers = visitorHeaders(
      new Headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.7', 'x-visitor-address': '198.51.100.1' }),
    );
    expect(headers['x-visitor-address']).toBe('203.0.113.7');
  });

  it('sends nothing extra without a secret', () => {
    vi.stubEnv('CRON_SECRET', '');
    expect(visitorHeaders(new Headers({ 'x-forwarded-for': '203.0.113.7' }))).toEqual({
      'x-forwarded-for': '203.0.113.7',
    });
  });
});
