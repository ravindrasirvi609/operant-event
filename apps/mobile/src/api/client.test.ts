import type { Tokens } from '@/session/token-store';
import { ApiClient } from './client';

const OLD: Tokens = { accessToken: 'old', refreshToken: 'refresh-1' };
const NEW: Tokens = { accessToken: 'new', refreshToken: 'refresh-2' };

const json = (status: number, body: unknown) =>
  ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) }) as Response;
const refused = json(401, { error: { message: 'Unauthorized' } });

interface Call {
  path: string;
  token?: string;
  headers: Record<string, string>;
  body?: string;
}

async function setup(answer: (call: Call) => Response | Promise<Response>, tokens: Tokens | null = OLD) {
  let saved = tokens;
  const calls: Call[] = [];
  const client = new ApiClient({
    baseUrl: 'https://api.test',
    store: {
      load: async () => saved,
      save: async (next) => void (saved = next),
      clear: async () => void (saved = null),
    },
    fetch: (async (url: string, init: RequestInit) => {
      const headers = init.headers as Record<string, string>;
      const call = {
        path: url.replace('https://api.test/', ''),
        token: headers.authorization?.replace('Bearer ', ''),
        headers,
        body: init.body as string,
      };
      calls.push(call);
      return answer(call);
    }) as unknown as typeof fetch,
  });
  const ended = jest.fn();
  client.onSessionEnded = ended;
  await client.restore();
  return { client, calls, ended, saved: () => saved };
}

/** Accepts only the renewed token, and each refresh token once. */
function strictServer() {
  let refreshToken = OLD.refreshToken;
  return ({ path, token, body }: Call) => {
    if (path === 'auth/refresh') {
      if (JSON.parse(body!).refreshToken !== refreshToken) return refused;
      refreshToken = NEW.refreshToken;
      return json(201, { ...NEW, user: { id: '1' } });
    }
    return token === NEW.accessToken ? json(200, { path }) : refused;
  };
}

it('sends the token, and the organization only when asked', async () => {
  const { client, calls } = await setup(() => json(200, {}));
  await client.get('registrations/mine');
  await client.get('conferences', { organizationId: 'org-1' });
  expect(calls[0].token).toBe('old');
  expect(calls[0].headers).not.toHaveProperty('x-organization-id');
  expect(calls[1].headers['x-organization-id']).toBe('org-1');
});

it('renews the session once for calls that fail together', async () => {
  const { client, calls, saved, ended } = await setup(strictServer());
  const answers = await Promise.all(['a', 'b', 'c'].map((path) => client.get(path)));
  expect(answers).toEqual([{ path: 'a' }, { path: 'b' }, { path: 'c' }]);
  expect(calls.filter(({ path }) => path === 'auth/refresh')).toHaveLength(1);
  expect(saved()).toEqual(NEW);
  expect(ended).not.toHaveBeenCalled();
});

it('uses the new token when a slow call fails after the renewal', async () => {
  const server = strictServer();
  let failSlowCall = () => {};
  const { client, calls } = await setup((call) =>
    call.path === 'slow' && call.token === 'old'
      ? new Promise<Response>((resolve) => (failSlowCall = () => resolve(refused)))
      : server(call),
  );
  const slow = client.get('slow');
  await client.get('fast');
  failSlowCall();
  await expect(slow).resolves.toEqual({ path: 'slow' });
  expect(calls.filter(({ path }) => path === 'auth/refresh')).toHaveLength(1);
});

it('ends the session when it cannot be renewed', async () => {
  const { client, saved, ended } = await setup(() => refused);
  await expect(client.get('a')).rejects.toMatchObject({ status: 401 });
  expect(saved()).toBeNull();
  expect(ended).toHaveBeenCalledTimes(1);
});

it('keeps the session when the connection drops during the renewal', async () => {
  const { client, saved, ended } = await setup(({ path }) => {
    if (path === 'auth/refresh') throw new TypeError('Network request failed');
    return refused;
  });
  await expect(client.get('a')).rejects.toMatchObject({ status: 0 });
  expect(saved()).toEqual(OLD);
  expect(ended).not.toHaveBeenCalled();
});

it('stays signed out when a renewal finishes after signing out', async () => {
  const server = strictServer();
  let finishRefresh = () => {};
  const { client, saved } = await setup((call) =>
    call.path === 'auth/refresh'
      ? new Promise<Response>((resolve) => (finishRefresh = () => resolve(server(call))))
      : server(call),
  );
  const pending = client.get('a').catch((error: unknown) => error);
  await new Promise((resolve) => setTimeout(resolve, 0));
  await client.end();
  finishRefresh();
  await pending;
  expect(saved()).toBeNull();
});

describe('when somebody else signs in during a renewal', () => {
  const OTHER: Tokens = { accessToken: 'other', refreshToken: 'refresh-other' };

  async function switchAccount(answerToRefresh: Response) {
    let finishRefresh = () => {};
    const setupResult = await setup(({ path, token }) => {
      if (path === 'auth/refresh') {
        return new Promise<Response>((resolve) => (finishRefresh = () => resolve(answerToRefresh)));
      }
      return path === 'auth/logout' || token === OTHER.accessToken ? json(200, { path }) : refused;
    });
    const { client } = setupResult;
    const pending = client.get('a').catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await client.end();
    await client.start(OTHER);
    finishRefresh();
    return { ...setupResult, answer: await pending };
  }

  it('keeps the new account, and closes the renewed session of the one before', async () => {
    const { client, calls, saved, answer } = await switchAccount(json(201, NEW));
    expect(answer).toMatchObject({ status: 401 });
    expect(saved()).toEqual(OTHER);
    expect(calls.at(-1)).toMatchObject({
      path: 'auth/logout',
      body: JSON.stringify({ refreshToken: NEW.refreshToken }),
    });
    await expect(client.get('b')).resolves.toEqual({ path: 'b' });
  });

  it('does not sign the new account out when the renewal is refused', async () => {
    const { saved, ended } = await switchAccount(refused);
    expect(saved()).toEqual(OTHER);
    expect(ended).not.toHaveBeenCalled();
  });
});

it('does not repeat a call of the account before as the new one', async () => {
  let failSlowCall = () => {};
  const { client, calls } = await setup(({ path }) =>
    path === 'slow'
      ? new Promise<Response>((resolve) => (failSlowCall = () => resolve(refused)))
      : json(200, {}),
  );
  const slow = client.post('slow').catch((error: unknown) => error);
  await client.end();
  await client.start(NEW);
  failSlowCall();
  expect(await slow).toMatchObject({ status: 401 });
  expect(calls.filter(({ path }) => path === 'slow')).toHaveLength(1);
});

it('does not try to renew after a wrong password', async () => {
  const { client, calls } = await setup(
    () => json(401, { error: { message: 'Invalid email or password.' } }),
    null,
  );
  await expect(client.post('auth/login', { body: {} })).rejects.toThrow('Invalid email or password.');
  expect(calls).toHaveLength(1);
});

it('signs out on the phone even without a connection', async () => {
  const { client, saved } = await setup(() => {
    throw new TypeError('Network request failed');
  });
  await client.end();
  expect(saved()).toBeNull();
});
