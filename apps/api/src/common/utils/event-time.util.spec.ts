import { toInstant } from './event-time.util';

const iso = (value: string, timeZone: string) =>
  toInstant(value, timeZone).toISOString();

describe('toInstant', () => {
  it('reads a time without an offset on the clock of the event', () => {
    expect(iso('2027-03-04T10:00:00', 'Asia/Kolkata')).toBe(
      '2027-03-04T04:30:00.000Z',
    );
    expect(iso('2027-03-04T10:00', 'America/New_York')).toBe(
      '2027-03-04T15:00:00.000Z',
    );
    expect(iso('2027-03-04T10:00:00', 'UTC')).toBe('2027-03-04T10:00:00.000Z');
  });

  it('keeps a time that says its own offset', () => {
    expect(iso('2027-03-04T10:00:00Z', 'Asia/Kolkata')).toBe(
      '2027-03-04T10:00:00.000Z',
    );
    expect(iso('2027-03-04T10:00:00-05:00', 'Asia/Kolkata')).toBe(
      '2027-03-04T15:00:00.000Z',
    );
  });

  it('reads a day without a time as its midnight at the event', () => {
    expect(iso('2027-03-04', 'Asia/Kolkata')).toBe('2027-03-03T18:30:00.000Z');
  });

  it('follows summer time on both sides of the change', () => {
    // New York moves its clocks at 02:00 on 14 March and 7 November 2027.
    expect(iso('2027-03-14T01:30', 'America/New_York')).toBe(
      '2027-03-14T06:30:00.000Z',
    );
    expect(iso('2027-03-14T03:30', 'America/New_York')).toBe(
      '2027-03-14T07:30:00.000Z',
    );
    expect(iso('2027-11-07T03:00', 'America/New_York')).toBe(
      '2027-11-07T08:00:00.000Z',
    );
  });
});
