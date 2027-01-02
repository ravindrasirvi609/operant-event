import type { MyEvent } from '@/api/types';
import { rolesAt, saysMoreThanTicket } from './my-roles';

const event = (roles: Partial<MyEvent>) =>
  ({ registrations: [], abstracts: null, reviews: null, talks: null, team: null, ...roles }) as MyEvent;
const ticket = { id: 'r-1', registrationNumber: 'REG-1', status: 'CONFIRMED', category: 'Student' } as const;

it('names every role of somebody who has several', () => {
  expect(
    rolesAt(
      event({
        registrations: [ticket],
        reviews: { total: 0, open: 0 },
        team: { organizationId: 'o-1', roles: ['Volunteer'], canCheckIn: true },
      }),
    ),
  ).toEqual(['Attendee', 'Reviewer', 'Volunteer']);
});

it('repeats the event of the ticket only when there is more to say', () => {
  expect(saysMoreThanTicket(event({ registrations: [ticket] }), 'r-1')).toBe(false);
  expect(saysMoreThanTicket(event({ registrations: [ticket] }), 'r-2')).toBe(true);
  expect(saysMoreThanTicket(event({ registrations: [ticket], talks: { sessions: 1 } }), 'r-1')).toBe(true);
  expect(saysMoreThanTicket(event({ reviews: { total: 0, open: 0 } }), undefined)).toBe(true);
});
