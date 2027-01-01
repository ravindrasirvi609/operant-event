import type { EventSummary } from '@/api/types';

const LOCALE = 'en-GB';

/** "₹1,500.00". An unknown currency code falls back to plain text. */
export function formatMoney(amount: number | string, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(amount));
  } catch {
    return `${currency} ${amount}`;
  }
}

const isoDay = (date: string, timeZone?: string) =>
  new Date(date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone });

/** "1 Jan 2027", on the phone's clock or in the given time zone. */
export const formatDate = (date: string, timeZone?: string) => isoDay(date, timeZone);

/** "1 Jan 2027, 14:30" */
export const formatDateTime = (date: string, timeZone?: string) =>
  `${isoDay(date, timeZone)}, ${formatTime(date, timeZone)}`;

/** "14:30" */
export const formatTime = (date: string, timeZone?: string) =>
  new Date(date).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone });

/** "Fri 1 Jan" */
export const formatDay = (date: string, timeZone?: string) =>
  new Date(date)
    .toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', timeZone })
    .replace(',', '');

/** "1 – 3 Mar 2027", in the event's own time zone. */
export function formatEventDates({
  startDate,
  endDate,
  timezone,
}: Pick<EventSummary, 'startDate' | 'endDate' | 'timezone'>) {
  const [start, end] = [isoDay(startDate, timezone), isoDay(endDate, timezone)];
  if (start === end) {
    return start;
  }
  const [startDay, startMonth, startYear] = start.split(' ');
  const [, endMonth, endYear] = end.split(' ');
  if (startYear !== endYear) {
    return `${start} – ${end}`;
  }
  return startMonth === endMonth ? `${startDay} – ${end}` : `${startDay} ${startMonth} – ${end}`;
}

export const placeOf = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(', ');

export const countOf = (amount: number, one: string, many = `${one}s`) =>
  `${amount.toLocaleString('en-IN')} ${amount === 1 ? one : many}`;
