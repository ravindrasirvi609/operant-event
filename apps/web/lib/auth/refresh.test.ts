import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/backend';
import { REFRESH_REUSE_MS, refreshTokens } from './refresh';

function fakeFetch(response: Response): typeof fetch {
  return vi.fn().mockResolvedValue(response) as unknown as typeof fetch;
}

const tokens = (name: string) => Response.json({ accessToken: `${name}-access`, refreshToken: `${name}-refresh` });

describe('refreshTokens', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('posts the refresh token to auth/refresh and returns the new token pair', async () => {
    const response = new Response(
      JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
    const fetchImpl = fakeFetch(response);

    const browserHeaders = new Headers({ 'x-forwarded-for': '203.0.113.7', 'user-agent': 'Firefox', cookie: 'a=b' });
    const result = await refreshTokens('http://backend/api/v1', 'old-refresh', browserHeaders, fetchImpl);

    expect(fetchImpl).toHaveBeenCalledWith('http://backend/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7', 'user-agent': 'Firefox' },
      body: JSON.stringify({ refreshToken: 'old-refresh' }),
    });
    expect(result).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' });
  });

  it('throws an ApiError when the refresh token is rejected', async () => {
    const response = new Response(JSON.stringify({ message: 'Invalid refresh token' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
    const fetchImpl = fakeFetch(response);

    await expect(
      refreshTokens('http://backend/api/v1', 'dead-refresh', new Headers(), fetchImpl),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('refreshes once for requests with the same token, also shortly afterwards', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn().mockResolvedValueOnce(tokens('first')).mockResolvedValueOnce(tokens('second'));
    const refresh = () => refreshTokens('http://backend/api/v1', 'shared', new Headers(), fetchImpl);

    const [one, two] = await Promise.all([refresh(), refresh()]);
    await vi.advanceTimersByTimeAsync(REFRESH_REUSE_MS - 1);
    expect([two, await refresh()]).toEqual([one, one]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect((await refresh()).accessToken).toBe('second-access');
  });

  it('tries again after a failure', async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(tokens('new'));
    const refresh = () => refreshTokens('http://backend/api/v1', 'unlucky', new Headers(), fetchImpl);

    await expect(refresh()).rejects.toThrow('fetch failed');
    expect((await refresh()).accessToken).toBe('new-access');
  });
});
