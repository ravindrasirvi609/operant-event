/** A date, or a date and time, that does not say which time zone it is in. */
const WALL_CLOCK = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}[\d:.]*)?$/;

/**
 * Organizers type "10:00" and mean 10:00 where the event is, whatever zone
 * their browser or this server is in. A time with its own offset is kept.
 */
export function toInstant(value: string, timeZone: string): Date {
  const match = WALL_CLOCK.exec(value);
  if (!match) {
    return new Date(value);
  }
  const asUtc = Date.parse(match[1] ? `${value}Z` : `${value}T00:00Z`);
  // The offset depends on the moment and the moment on the offset, so the
  // second look settles times close to a summer time change.
  const guess = asUtc - offsetAt(asUtc, timeZone);
  return new Date(asUtc - offsetAt(guess, timeZone));
}

/** The last moment of a calendar day, which is stored as its midnight in UTC. */
export function endOfDay(day: Date, timeZone: string): Date {
  return toInstant(`${day.toISOString().slice(0, 10)}T23:59:59.999`, timeZone);
}

/** How far the clocks of a zone are ahead of UTC, in milliseconds. */
function offsetAt(instant: number, timeZone: string): number {
  const second = Math.floor(instant / 1000) * 1000;
  // Swedish writes dates the ISO way: "2027-03-04 10:00:00".
  const local = new Date(second).toLocaleString('sv-SE', { timeZone });
  return Date.parse(`${local.replace(' ', 'T')}Z`) - second;
}
