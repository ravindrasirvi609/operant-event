import type { NextResponse } from 'next/server';
import { ACCESS_TOKEN_COOKIE, ACTIVE_ORG_COOKIE, authCookieOptions, REFRESH_TOKEN_COOKIE } from './cookies';
import type { TokenPair } from './refresh';

interface CookieEnv {
  nodeEnv: string;
  domain?: string;
}

export function applyTokenCookies(response: NextResponse, tokens: TokenPair, env: CookieEnv): void {
  const options = authCookieOptions(env);
  response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, options);
  response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, options);
}

/**
 * For a session that is over. A browser removes a cookie only when the domain
 * and path match those it was set with. The active organization is kept for
 * the next login.
 */
export function clearTokenCookies(response: NextResponse, env: CookieEnv): void {
  const { path, domain } = authCookieOptions(env);
  response.cookies.delete({ name: ACCESS_TOKEN_COOKIE, path, domain });
  response.cookies.delete({ name: REFRESH_TOKEN_COOKIE, path, domain });
}

/** Logout must always succeed client-side, even if the backend call fails — clear regardless. */
export function clearAuthCookies(response: NextResponse, env: CookieEnv): void {
  clearTokenCookies(response, env);
  response.cookies.delete(ACTIVE_ORG_COOKIE);
}
