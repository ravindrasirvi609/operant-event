import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MyEvent } from '@/lib/my-events/types';
import { useActiveOrgStore } from '@/lib/org/active-org.store';
import { renderWithApi } from '@/test/render-with-api';
import { MyEvents } from './my-events';

const nothing = { registrations: [], abstracts: null, reviews: null, talks: null, team: null };
const event = (id: string, name: string, day: string, roles: Partial<MyEvent>): MyEvent => ({
  ...nothing,
  ...roles,
  conference: {
    id, name, slug: id, startDate: `${day}T00:00:00.000Z`, endDate: `${day}T00:00:00.000Z`, timezone: 'Asia/Kolkata',
    venueName: null, city: 'Pune', country: 'India', organization: { name: 'Science Society', slug: 's', brandColor: null },
  },
});

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-03-01T12:00:00Z'), toFake: ['Date'] });
  useActiveOrgStore.setState({ activeOrgId: 'o-1' });
});
afterEach(() => vi.useRealTimers());

it('shows each role a person has, event by event', async () => {
  renderWithApi(<MyEvents />, {
    'GET my-events': () => [
      event('old', 'Last year', '2026-03-01', { abstracts: { total: 1, needRevision: 0 } }),
      event('a', 'Sleep congress', '2027-03-01', {
        registrations: [{ id: 'r-1', registrationNumber: 'REG-7', status: 'CONFIRMED', category: 'Student' }],
        talks: { sessions: 2 },
      }),
      event('b', 'Heart congress', '2027-04-01', { reviews: { total: 3, open: 1 } }),
    ],
  });
  const at = async (name: string) =>
    within(await screen.findByRole('article', { name }))
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
  expect(await at('Sleep congress')).toEqual(['/registrations/r-1', '/my-talks#a']);
  expect(await at('Heart congress')).toEqual(['/my-reviews']);
  expect(screen.getByText('1 to do')).toBeInTheDocument();
  expect(screen.getAllByRole('article').map((article) => within(article).getByRole('heading').textContent)).toEqual([
    'Sleep congress', 'Heart congress', 'Last year',
  ]);
});

it('opens team pages in the organization of the event', async () => {
  renderWithApi(<MyEvents />, {
    'GET my-events': () => [
      event('a', 'Sleep congress', '2027-03-01', {
        team: { organizationId: 'o-2', roles: ['Volunteer'], canCheckIn: true },
      }),
    ],
  });
  const link = await screen.findByRole('link', { name: /Check people in/ });
  expect(link).toHaveAttribute('href', '/checkin/a');
  link.addEventListener('click', (click) => click.preventDefault());
  await userEvent.click(link);
  expect(useActiveOrgStore.getState().activeOrgId).toBe('o-2');
});
