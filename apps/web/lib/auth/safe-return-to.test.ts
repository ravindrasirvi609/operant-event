import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './safe-return-to';

describe('safeReturnTo', () => {
  it.each(['/conferences/1', '/my-abstracts?tab=drafts', '/a#section'])('keeps the in-app path %s', (path) => {
    expect(safeReturnTo(path)).toBe(path);
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n\\evil.example',
    '/.//evil.example',
    '/a/..//evil.example',
    'javascript:alert(1)',
    'conferences/1',
  ])('rejects %j, which could leave the app', (value) => {
    expect(safeReturnTo(value)).toBeNull();
  });

  it.each([null, '', '/', '/login', '/login?returnTo=%2Flogin'])('ignores %j, which is not a useful destination', (value) => {
    expect(safeReturnTo(value)).toBeNull();
  });
});
