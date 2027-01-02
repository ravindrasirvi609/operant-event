import type { MyRegistration, RegistrationStatus } from '@/api/types';
import { arrangeRegistrations } from './next-event';

const now = new Date('2027-03-02T10:00:00Z');
const registration = (
  id: string,
  startDate: string,
  endDate: string,
  status: RegistrationStatus = 'CONFIRMED',
) => ({ id, status, conference: { startDate, endDate } }) as MyRegistration;

it('puts the event that is on now first, until the end of its last day', () => {
  const { next, upcoming, past } = arrangeRegistrations(
    [
      registration('later', '2027-05-01', '2027-05-02'),
      registration('today', '2027-03-01', '2027-03-02'),
      registration('over', '2027-02-01', '2027-02-02'),
    ],
    now,
  );
  expect(next?.id).toBe('today');
  expect(upcoming.map(({ id }) => id)).toEqual(['later']);
  expect(past.map(({ id }) => id)).toEqual(['over']);
});

it('never offers a cancelled ticket as the next one', () => {
  const { next, past } = arrangeRegistrations(
    [registration('cancelled', '2027-04-01', '2027-04-02', 'CANCELLED')],
    now,
  );
  expect(next).toBeUndefined();
  expect(past).toHaveLength(1);
});
