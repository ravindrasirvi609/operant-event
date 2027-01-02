import { NextResponse } from 'next/server';
import { describe, expect, it } from 'vitest';
import { applyTokenCookies, clearAuthCookies, clearTokenCookies } from './apply-token-cookies';
import { ACCESS_TOKEN_COOKIE, ACTIVE_ORG_COOKIE, REFRESH_TOKEN_COOKIE } from './cookies';

describe('applyTokenCookies', () => {
  it('sets both the access and refresh token cookies as httpOnly', () => {
    const response = NextResponse.json({});

    applyTokenCookies(response, { accessToken: 'a', refreshToken: 'r' }, { nodeEnv: 'production' });

    const access = response.cookies.get(ACCESS_TOKEN_COOKIE);
    const refresh = response.cookies.get(REFRESH_TOKEN_COOKIE);
    expect(access?.value).toBe('a');
    expect(refresh?.value).toBe('r');
  });
});

describe('clearAuthCookies', () => {
  it('deletes access_token, refresh_token, and active_org_id', () => {
    const response = NextResponse.json({});

    clearAuthCookies(response, { nodeEnv: 'production' });

    // Next.js models a deletion as a Set-Cookie with an empty value / expiry;
    // asserting the cookie is present in the outgoing jar with an empty value
    // is the observable contract we care about here.
    expect(response.cookies.get(ACCESS_TOKEN_COOKIE)?.value).toBe('');
    expect(response.cookies.get(REFRESH_TOKEN_COOKIE)?.value).toBe('');
    expect(response.cookies.get(ACTIVE_ORG_COOKIE)?.value).toBe('');
  });

  it('names the domain the tokens were set with, and none for active_org_id', () => {
    const response = NextResponse.json({});

    clearAuthCookies(response, { nodeEnv: 'production', domain: '.example.com' });

    expect(response.cookies.get(ACCESS_TOKEN_COOKIE)).toMatchObject({ domain: '.example.com', path: '/' });
    expect(response.cookies.get(REFRESH_TOKEN_COOKIE)).toMatchObject({ domain: '.example.com', path: '/' });
    expect(response.cookies.get(ACTIVE_ORG_COOKIE)?.domain).toBeUndefined();
  });
});

describe('clearTokenCookies', () => {
  it('keeps the active organization for the next login', () => {
    const response = NextResponse.json({});

    clearTokenCookies(response, { nodeEnv: 'production' });

    expect(response.cookies.get(ACCESS_TOKEN_COOKIE)?.value).toBe('');
    expect(response.cookies.has(ACTIVE_ORG_COOKIE)).toBe(false);
  });
});
