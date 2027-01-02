import { describe, expect, it } from 'vitest';
import { formatEventDay, formatEventTimes, toFieldValue } from './event-time';

const session = { startTime: '2027-03-04T04:30:00.000Z', endTime: '2027-03-04T06:00:00.000Z' };

describe('event time', () => {
  it('is the clock of the event, not of the browser', () => {
    expect(formatEventTimes(session, 'Asia/Kolkata')).toBe('10:00 – 11:30');
    expect(formatEventTimes(session, 'America/New_York')).toBe('23:30 – 01:00');
  });

  it('takes the day from the same clock', () => {
    expect(formatEventDay(session.startTime, 'Asia/Kolkata')).toBe('4 Mar 2027');
    expect(formatEventDay(session.startTime, 'America/New_York')).toBe('3 Mar 2027');
  });

  it('fills a date and time field with what the organizer typed', () => {
    expect(toFieldValue(session.startTime, 'Asia/Kolkata')).toBe('2027-03-04T10:00');
    expect(toFieldValue('2027-03-03T18:30:00.000Z', 'Asia/Kolkata')).toBe('2027-03-04T00:00');
  });
});
