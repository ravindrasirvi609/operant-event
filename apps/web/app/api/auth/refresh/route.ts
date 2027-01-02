import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { loadEnv } from '@/lib/env';
import { ApiError } from '@/lib/api/backend';
import { UNREACHABLE_BACKEND_STATUS, unreachableBackendBody } from '@/lib/api/unreachable-backend';
import { applyTokenCookies, clearTokenCookies } from '@/lib/auth/apply-token-cookies';
import { REFRESH_TOKEN_COOKIE } from '@/lib/auth/cookies';
import { refreshTokens } from '@/lib/auth/refresh';

/** For a refresh asked for by the browser; the proxy refreshes by itself on a 401. */
export async function POST(request: Request) {
  const env = loadEnv();
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  const cookieEnv = { nodeEnv: env.NODE_ENV, domain: env.COOKIE_DOMAIN };

  if (!refreshToken) {
    return NextResponse.json({ message: 'No refresh token present.' }, { status: 401 });
  }

  try {
    const tokens = await refreshTokens(env.BACKEND_API_URL, refreshToken, request.headers);
    const response = NextResponse.json({ ok: true });
    applyTokenCookies(response, tokens, cookieEnv);
    return response;
  } catch (error) {
    if (!(error instanceof ApiError)) {
      return NextResponse.json(unreachableBackendBody(), { status: UNREACHABLE_BACKEND_STATUS });
    }
    const response = NextResponse.json({ message: error.message }, { status: error.status });
    if (error.status === 401) {
      clearTokenCookies(response, cookieEnv);
    }
    return response;
  }
}
