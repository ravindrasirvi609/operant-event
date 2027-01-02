import { isSameEmail } from './same-email.util';

describe('isSameEmail', () => {
  it('ignores case and surrounding spaces', () => {
    expect(isSameEmail(' Asha@Example.org', 'asha@example.org')).toBe(true);
  });

  it('never matches a missing address', () => {
    expect(isSameEmail(null, null)).toBe(false);
    expect(isSameEmail('', '')).toBe(false);
    expect(isSameEmail('asha@example.org', undefined)).toBe(false);
  });

  it('takes wildcard characters literally', () => {
    expect(isSameEmail('a_b@example.org', 'axb@example.org')).toBe(false);
    expect(isSameEmail('%@example.org', 'asha@example.org')).toBe(false);
  });
});
