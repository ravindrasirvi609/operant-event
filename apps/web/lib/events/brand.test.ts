import { describe, expect, it } from 'vitest';
import { brandStyle, externalHref, formatCountdown, isOver, surfaceOf } from './brand';

describe('brandStyle', () => {
  it('keeps text readable on any brand colour', () => {
    expect(brandStyle('#ffee00')).toEqual({ backgroundColor: '#ffee00', color: '#000000' });
    expect(brandStyle('#0a2540')).toEqual({ backgroundColor: '#0a2540', color: '#ffffff' });
  });

  it('leaves the default look without a colour', () => {
    expect(brandStyle(null)).toBeUndefined();
  });
});

describe('externalHref', () => {
  it('adds the missing scheme and refuses others', () => {
    expect(externalHref('example.com')).toBe('https://example.com');
    expect(externalHref('http://example.com')).toBe('http://example.com');
    expect(externalHref('javascript:alert(1)')).toBe('https://javascript:alert(1)');
  });
});

describe('surfaceOf', () => {
  it('gives an organization without a colour one that stays', () => {
    expect(surfaceOf(null, 'apti/apticon')).toEqual(surfaceOf(null, 'apti/apticon'));
    expect(surfaceOf('#0a2540', 'apti/apticon')).toEqual({ backgroundColor: '#0a2540', color: '#ffffff' });
  });
});

describe('formatCountdown', () => {
  const event = {
    startDate: '2027-03-01T00:00:00.000Z',
    endDate: '2027-03-02T00:00:00.000Z',
    timezone: 'Asia/Kolkata',
  };

  it.each([
    ['2027-02-19T06:00:00.000Z', 'Starts in 10 days'],
    ['2027-02-28T06:00:00.000Z', 'Starts tomorrow'],
    // Still 28 February in UTC.
    ['2027-02-28T18:45:00.000Z', 'Happening now'],
    ['2027-03-02T18:00:00.000Z', 'Happening now'],
    ['2027-03-02T18:45:00.000Z', 'This event is over'],
  ])('at %s says "%s"', (now, text) => {
    expect(formatCountdown(event, new Date(now))).toBe(text);
  });

  it('goes by the day west of Greenwich too', () => {
    const inNewYork = { ...event, timezone: 'America/New_York' };
    // Already 1 March in UTC, still the evening before in New York.
    expect(formatCountdown(inNewYork, new Date('2027-03-01T03:00:00.000Z'))).toBe('Starts tomorrow');
  });

  it('counts the last day as part of the event', () => {
    expect(isOver(event, new Date('2027-03-02T18:00:00.000Z'))).toBe(false);
    expect(isOver(event, new Date('2027-03-02T18:45:00.000Z'))).toBe(true);
  });
});
