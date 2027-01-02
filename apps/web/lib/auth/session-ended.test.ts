import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/backend';
import { loginPathAfter } from './session-ended';

describe('loginPathAfter', () => {
  const ended = new ApiError(401, 'Unauthorized');

  it('leads to the login page and back', () => {
    expect(loginPathAfter(ended, '/my-abstracts?tab=drafts')).toBe('/login?returnTo=%2Fmy-abstracts%3Ftab%3Ddrafts');
  });

  it.each(['/login', '/events/apti', '/verify/ABC123', '/conferences/c-1/program/view'])(
    'stays on %s, which needs no account',
    (path) => {
      expect(loginPathAfter(ended, path)).toBeNull();
    },
  );

  it.each([new ApiError(403, 'Forbidden'), new ApiError(502, 'Unavailable'), new TypeError('Failed to fetch')])(
    'stays after %s',
    (error) => {
      expect(loginPathAfter(error, '/')).toBeNull();
    },
  );
});
