import { formatDay } from './format';

/** Sessions by the day they start on, where the event is. */
export function groupByDay<T extends { startTime: string }>(sessions: T[], timezone?: string) {
  const days = new Map<string, T[]>();
  for (const session of [...sessions].sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    const day = formatDay(session.startTime, timezone);
    days.set(day, [...(days.get(day) ?? []), session]);
  }
  return [...days].map(([day, items]) => ({ day, items }));
}
