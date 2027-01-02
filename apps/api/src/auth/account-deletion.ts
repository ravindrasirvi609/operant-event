/** How long somebody can still change their mind. */
const GRACE_PERIOD_MS = 1000 * 60 * 60 * 24 * 30;

export function deletesAt(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + GRACE_PERIOD_MS);
}

/** Accounts closed before this moment have to go at `now`. */
export function deletionCutoff(now: Date): Date {
  return new Date(now.getTime() - GRACE_PERIOD_MS);
}

/** e.g. "1 February 2027" */
export function formatDeletionDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
