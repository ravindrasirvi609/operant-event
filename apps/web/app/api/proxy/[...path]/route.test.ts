import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET } from './route';

const cookies = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (cookies.has(name) ? { value: cookies.get(name) } : undefined) }),
}));

beforeEach(() => {
  vi.stubEnv('BACKEND_API_URL', 'http://backend/api/v1');
  vi.stubEnv('COOKIE_DOMAIN', '.example.com');
  cookies.set('access_token', 'stale').set('active_org_id', 'o-1');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const get = () =>
  GET(new NextRequest('http://localhost/api/proxy/auth/me'), { params: Promise.resolve({ path: ['auth', 'me'] }) });

it('removes the tokens when the session is over', async () => {
  cookies.set('refresh_token', 'ended');
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => Response.json({}, { status: 401 })));

  const response = await get();

  expect(response.status).toBe(401);
  expect(response.cookies.get('access_token')).toMatchObject({ value: '', domain: '.example.com' });
  expect(response.cookies.get('refresh_token')).toMatchObject({ value: '', domain: '.example.com' });
  expect(response.cookies.has('active_org_id')).toBe(false);
});

it('keeps the session when the API goes away during the refresh', async () => {
  cookies.set('refresh_token', 'good');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(Response.json({}, { status: 401 })).mockRejectedValueOnce(new TypeError('fetch failed')),
  );

  const response = await get();

  expect(response.status).toBe(502);
  expect(response.cookies.getAll()).toEqual([]);
});
