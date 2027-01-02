import type { Tokens } from '@/session/token-store';
import { ApiError } from './errors';

const TIMEOUT_MS = 20_000;
/** Uploads may be 5 MB on hotel wifi. */
const UPLOAD_TIMEOUT_MS = 120_000;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  body?: unknown;
  /** Organizer calls work inside one organization. */
  organizationId?: string;
  signal?: AbortSignal;
  /** For calls somebody stands waiting for. */
  timeoutMs?: number;
}

interface ClientOptions {
  baseUrl: string;
  store: {
    load(): Promise<Tokens | null>;
    save(tokens: Tokens): Promise<unknown>;
    clear(): Promise<unknown>;
  };
  fetch?: typeof fetch;
}

/** One sign-in. Its tokens are replaced when they run out; signing in again makes another one. */
interface Session {
  tokens: Tokens;
  refreshing: Promise<Tokens | null> | null;
}

/** Talks to the API as the signed-in person, and renews the session when it runs out. */
export class ApiClient {
  private session: Session | null = null;
  /** Called when the server ends the session: it expired, or it was revoked from another device. */
  onSessionEnded: () => void = () => {};

  constructor(private readonly options: ClientOptions) {}

  /** Reads the saved session. True when somebody is signed in. */
  async restore(): Promise<boolean> {
    const tokens = await this.options.store.load();
    this.session = tokens && { tokens, refreshing: null };
    return tokens !== null;
  }

  async start(tokens: Tokens): Promise<void> {
    this.session = { tokens, refreshing: null };
    await this.options.store.save(tokens);
  }

  /** Signs out here even when the server cannot be told. */
  async end(): Promise<void> {
    const refreshToken = this.session?.tokens.refreshToken;
    await this.forget();
    if (refreshToken) {
      await this.send('POST', 'auth/logout', { body: { refreshToken } }, null).catch(() => undefined);
    }
  }

  get = <T>(path: string, options?: RequestOptions) => this.request<T>('GET', path, options);
  post = <T>(path: string, options?: RequestOptions) => this.request<T>('POST', path, options);
  put = <T>(path: string, options?: RequestOptions) => this.request<T>('PUT', path, options);
  patch = <T>(path: string, options?: RequestOptions) => this.request<T>('PATCH', path, options);
  delete = <T>(path: string, options?: RequestOptions) => this.request<T>('DELETE', path, options);

  url = (path: string) => `${this.options.baseUrl}/${path}`;

  async bytes(path: string, options: RequestOptions = {}): Promise<Uint8Array<ArrayBuffer>> {
    const response = await this.authorized('GET', path, options);
    return new Uint8Array(await response.arrayBuffer());
  }

  private async request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.authorized(method, path, options);
    const text = await response.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  private async authorized(method: Method, path: string, options: RequestOptions): Promise<Response> {
    const session = this.session;
    const used = session?.tokens ?? null;
    try {
      return await this.send(method, path, options, used);
    } catch (error) {
      if (!session || !used || !(error instanceof ApiError) || error.status !== 401) {
        throw error;
      }
      const renewed = await this.renew(session, used);
      if (!renewed) {
        throw error;
      }
      return this.send(method, path, options, renewed);
    }
  }

  /** A refresh token works once, so calls that fail together have to share one renewal. */
  private renew(session: Session, used: Tokens): Promise<Tokens | null> {
    // Somebody else may have signed in since: a call of the person before is not repeated as them.
    if (this.session !== session) {
      return Promise.resolve(null);
    }
    if (session.tokens !== used) {
      return Promise.resolve(session.tokens);
    }
    session.refreshing ??= this.refresh(session).finally(() => {
      session.refreshing = null;
    });
    return session.refreshing;
  }

  private async refresh(session: Session): Promise<Tokens | null> {
    const { refreshToken } = session.tokens;
    try {
      const response = await this.send('POST', 'auth/refresh', { body: { refreshToken } }, null);
      const renewed = (await response.json()) as Tokens;
      // Signed out while the answer was on its way, so the renewed session has to go too.
      if (this.session !== session) {
        await this.send('POST', 'auth/logout', { body: { refreshToken: renewed.refreshToken } }, null);
        return null;
      }
      session.tokens = { accessToken: renewed.accessToken, refreshToken: renewed.refreshToken };
      await this.options.store.save(session.tokens);
      return this.session === session ? session.tokens : null;
    } catch (error) {
      // Only a refusal ends the session. Without a connection it is kept for later.
      if (error instanceof ApiError && error.status === 401) {
        if (this.session !== session) {
          return null;
        }
        await this.forget();
        this.onSessionEnded();
        return null;
      }
      throw error;
    }
  }

  private async forget(): Promise<void> {
    this.session = null;
    await this.options.store.clear();
  }

  private async send(
    method: Method,
    path: string,
    { body, organizationId, signal, timeoutMs }: RequestOptions,
    tokens: Tokens | null,
  ): Promise<Response> {
    const isForm = body instanceof FormData;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timer = setTimeout(abort, timeoutMs ?? (isForm ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS));
    signal?.addEventListener('abort', abort);
    try {
      const response = await (this.options.fetch ?? fetch)(this.url(path), {
        method,
        headers: {
          accept: 'application/json',
          ...(tokens && { authorization: `Bearer ${tokens.accessToken}` }),
          ...(organizationId && { 'x-organization-id': organizationId }),
          ...(body !== undefined && !isForm && { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw await toApiError(response);
      }
      return response;
    } catch (error) {
      if (error instanceof ApiError || signal?.aborted) {
        throw error;
      }
      throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
}

/** Errors arrive as { error: { code, message, correlationId } }. */
async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  return new ApiError(response.status, body?.error?.message ?? '');
}
