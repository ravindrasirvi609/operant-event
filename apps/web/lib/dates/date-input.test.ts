import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { endOfDayIso, startOfDayIso, toDateInputValue } from './date-input';

describe('date inputs', () => {
  const original = process.env.TZ;
  afterEach(() => {
    process.env.TZ = original;
  });

  describe.each(['Asia/Kolkata', 'UTC', 'America/New_York'])('in %s', (zone) => {
    beforeEach(() => {
      process.env.TZ = zone;
    });

    it('show the same day again after saving', () => {
      expect(toDateInputValue(startOfDayIso('2027-03-05'))).toBe('2027-03-05');
      expect(toDateInputValue(endOfDayIso('2027-03-05'))).toBe('2027-03-05');
    });

    it('cover the whole last day', () => {
      expect(new Date(endOfDayIso('2027-03-05')!).getTime()).toBe(new Date('2027-03-05T23:59:59.999').getTime());
    });
  });

  it('treat blank and invalid values as no date', () => {
    expect(startOfDayIso('')).toBeUndefined();
    expect(endOfDayIso('nonsense')).toBeUndefined();
    expect(toDateInputValue(null)).toBe('');
  });
});
