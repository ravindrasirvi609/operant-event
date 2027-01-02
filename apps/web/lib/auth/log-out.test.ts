import { afterEach, expect, it, vi } from 'vitest';
import { logOut } from './log-out';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('ends the session, then loads the login page anew', async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true }));
  const assign = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('location', { assign });

  await logOut();

  expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' });
  expect(assign).toHaveBeenCalledWith('/login');
});
