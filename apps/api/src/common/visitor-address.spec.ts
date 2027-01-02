import express from 'express';
import request from 'supertest';
import { visitorAddress } from './visitor-address';

const SECRET = 'test-secret-0123456789';
// The same value is in apps/web/lib/api/visitor-headers.test.ts.
const SIGNATURE =
  'b163a39799b71f880f7b29b3ea4a18cfa1372b76bb0ffbfc0b067ec7163066f5';

describe('visitorAddress', () => {
  const addressSeen = async (
    headers: Record<string, string>,
    secret: string | undefined = SECRET,
  ) => {
    const app = express();
    app.set('trust proxy', 'loopback');
    app.use(visitorAddress(secret));
    app.get('/', (req, res) => res.json({ ip: req.ip }));
    const response = await request(app)
      .get('/')
      .set({ 'x-forwarded-for': '192.0.2.1', ...headers });
    return (response.body as { ip: string }).ip;
  };

  it('believes an address that the website signed', async () => {
    expect(
      await addressSeen({
        'x-visitor-address': '203.0.113.7',
        'x-visitor-signature': SIGNATURE,
      }),
    ).toBe('203.0.113.7');
  });

  it.each([
    ['no signature', { 'x-visitor-address': '203.0.113.7' }],
    [
      'a made-up signature',
      { 'x-visitor-address': '203.0.113.7', 'x-visitor-signature': 'abc' },
    ],
    [
      'the signature of another address',
      { 'x-visitor-address': '203.0.113.8', 'x-visitor-signature': SIGNATURE },
    ],
  ])('ignores an address with %s', async (_case, headers) => {
    expect(await addressSeen(headers)).toBe('192.0.2.1');
  });

  it('ignores the header when there is no secret', async () => {
    expect(
      await addressSeen(
        {
          'x-visitor-address': '203.0.113.7',
          'x-visitor-signature': SIGNATURE,
        },
        '',
      ),
    ).toBe('192.0.2.1');
  });
});
