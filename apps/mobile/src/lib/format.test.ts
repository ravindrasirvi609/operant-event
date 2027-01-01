import { countOf, formatDay, formatEventDates, formatMoney, formatTime } from './format';

const event = (startDate: string, endDate: string, timezone = 'UTC') => ({ startDate, endDate, timezone });

it('shortens event dates as far as they stay clear', () => {
  expect(formatEventDates(event('2027-03-01', '2027-03-01'))).toBe('1 Mar 2027');
  expect(formatEventDates(event('2027-03-01', '2027-03-03'))).toBe('1 – 3 Mar 2027');
  expect(formatEventDates(event('2027-03-30', '2027-04-02'))).toBe('30 Mar – 2 Apr 2027');
  expect(formatEventDates(event('2027-12-30', '2028-01-02'))).toBe('30 Dec 2027 – 2 Jan 2028');
});

it("uses the event's own time zone", () => {
  const evening = '2027-03-01T20:00:00.000Z';
  expect(formatEventDates(event(evening, evening, 'Asia/Kolkata'))).toBe('2 Mar 2027');
  expect(formatTime(evening, 'Asia/Kolkata')).toBe('01:30');
  expect(formatDay(evening, 'UTC')).toBe('Mon 1 Mar');
});

it('formats amounts sent as text, and unknown currencies', () => {
  expect(formatMoney('1500', 'INR')).toBe('₹1,500.00');
  expect(formatMoney('10', 'Rupees')).toBe('Rupees 10');
});

it('counts', () => {
  expect(countOf(1, 'payment')).toBe('1 payment');
  expect(countOf(2, 'entry', 'entries')).toBe('2 entries');
});
