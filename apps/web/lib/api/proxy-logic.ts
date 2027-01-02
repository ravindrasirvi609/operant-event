import { refreshTokens, type TokenPair } from '../auth/refresh';
import { ApiError } from './backend';
import { visitorHeaders } from './visitor-headers';

/**
 * Rebuilds the backend path from decoded route segments. Each segment is
 * re-encoded so an encoded slash stays data, and dot segments are refused, so
 * a request can never climb out of the API prefix.
 */
export function buildTargetPath(segments: string[], search: string): string | null {
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    return null;
  }
  return segments.map(encodeURIComponent).join('/') + search;
}

export interface BuildForwardRequestInput {
  backendApiUrl: string;
  path: string;
  method: string;
  /** The incoming browser request's headers — only content-type and who is calling are copied through; Authorization/Cookie never are. */
  headers: Headers;
  body: BodyInit | null;
  accessToken: string | undefined;
  activeOrgId: string | undefined;
}

export interface ForwardRequest {
  url: string;
  init: RequestInit;
}

/** The only place Authorization/x-organization-id get attached to an outgoing backend request. */
export function buildForwardRequest(input: BuildForwardRequestInput): ForwardRequest {
  const headers = new Headers(visitorHeaders(input.headers));
  const contentType = input.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }
  if (input.accessToken) {
    headers.set('authorization', `Bearer ${input.accessToken}`);
  }
  if (input.activeOrgId) {
    headers.set('x-organization-id', input.activeOrgId);
  }

  return {
    url: `${input.backendApiUrl}/${input.path}`,
    init: { method: input.method, headers, body: input.body },
  };
}

export interface ProxyRequestDeps {
  backendApiUrl: string;
  accessToken: string | undefined;
  refreshToken: string | undefined;
  activeOrgId: string | undefined;
  fetchImpl: typeof fetch;
}

export interface ProxyRequestResult {
  response: Response;
  /** Set only when a refresh actually happened — the caller must persist these as new cookies. */
  refreshedTokens?: TokenPair;
  /** The person has to log in again — the caller must remove the token cookies. */
  sessionEnded?: boolean;
}

/**
 * Forwards one request to the backend. On a 401, refreshes the token pair
 * once and retries the same request exactly once — a second 401 (either the
 * refresh call itself, or the retried request) is returned to the caller
 * as-is, never retried further. A refresh that fails for any other reason is
 * thrown: the session may still be good, so it must not look like a 401.
 */
export async function proxyRequest(
  path: string,
  method: string,
  headers: Headers,
  body: BodyInit | null,
  deps: ProxyRequestDeps,
): Promise<ProxyRequestResult> {
  const first = buildForwardRequest({
    backendApiUrl: deps.backendApiUrl,
    path,
    method,
    headers,
    body,
    accessToken: deps.accessToken,
    activeOrgId: deps.activeOrgId,
  });
  const response = await deps.fetchImpl(first.url, first.init);

  if (response.status !== 401) {
    return { response };
  }
  if (!deps.refreshToken) {
    return { response, sessionEnded: Boolean(deps.accessToken) };
  }

  let refreshedTokens: TokenPair;
  try {
    refreshedTokens = await refreshTokens(deps.backendApiUrl, deps.refreshToken, headers, deps.fetchImpl);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { response, sessionEnded: true };
    }
    throw error;
  }

  const retry = buildForwardRequest({
    backendApiUrl: deps.backendApiUrl,
    path,
    method,
    headers,
    body,
    accessToken: refreshedTokens.accessToken,
    activeOrgId: deps.activeOrgId,
  });
  const retryResponse = await deps.fetchImpl(retry.url, retry.init);
  return { response: retryResponse, refreshedTokens };
}
