import { parseApiResponse } from '../api/backend';
import { visitorHeaders } from '../api/visitor-headers';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** Long enough for every request the browser sent before it stored the new tokens. */
export const REFRESH_REUSE_MS = 30_000;

const refreshes = new Map<string, Promise<TokenPair>>();

async function requestTokens(
  backendApiUrl: string,
  refreshToken: string,
  browserHeaders: Headers,
  fetchImpl: typeof fetch,
): Promise<TokenPair> {
  const response = await fetchImpl(`${backendApiUrl}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...visitorHeaders(browserHeaders) },
    body: JSON.stringify({ refreshToken }),
  });
  return parseApiResponse<TokenPair>(response);
}

/**
 * The one place that talks to `auth/refresh`. A refresh token works once, and
 * a page sends several requests at the same time, so they share one refresh.
 */
export function refreshTokens(
  backendApiUrl: string,
  refreshToken: string,
  browserHeaders: Headers,
  fetchImpl: typeof fetch = fetch,
): Promise<TokenPair> {
  const earlier = refreshes.get(refreshToken);
  if (earlier) {
    return earlier;
  }
  const refresh = requestTokens(backendApiUrl, refreshToken, browserHeaders, fetchImpl);
  refreshes.set(refreshToken, refresh);
  const forget = () => refreshes.delete(refreshToken);
  refresh.then(() => setTimeout(forget, REFRESH_REUSE_MS), forget);
  return refresh;
}
