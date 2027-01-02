import type { MyEvent } from '@/api/types';

/** What somebody is at an event, in a few words: "Attendee, Reviewer, Volunteer". */
export const rolesAt = ({ registrations, abstracts, reviews, talks, team }: MyEvent): string[] => [
  ...(registrations.length > 0 ? ['Attendee'] : []),
  ...(talks ? ['Speaker'] : []),
  ...(reviews ? ['Reviewer'] : []),
  ...(abstracts ? ['Author'] : []),
  ...(team?.roles ?? []),
];

/** The ticket on top already says everything about an event where somebody only attends. */
export const saysMoreThanTicket = (event: MyEvent, registrationId: string | undefined): boolean =>
  rolesAt(event).length > 1 ||
  event.registrations.length !== 1 ||
  event.registrations[0].id !== registrationId;
