import type { MyRegistration } from '@/api/types';

const DAY = 86_400_000;

/** An event counts as over a day after its end date, which is saved as the start of its last day. */
export const isOver = ({ endDate }: { endDate: string }, now = new Date()) =>
  new Date(endDate).getTime() + DAY < now.getTime();

const isActive = ({ status }: MyRegistration) => status !== 'CANCELLED' && status !== 'REFUNDED';

/** Splits registrations into the one to have at hand, the others ahead, and the rest. */
export function arrangeRegistrations(registrations: MyRegistration[], now = new Date()) {
  const ahead = registrations
    .filter((registration) => isActive(registration) && !isOver(registration.conference, now))
    .sort((a, b) => a.conference.startDate.localeCompare(b.conference.startDate));
  const [next, ...upcoming] = ahead;
  return { next, upcoming, past: registrations.filter((registration) => !ahead.includes(registration)) };
}
