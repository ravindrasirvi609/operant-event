import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import type { DirectoryEvent } from '@/lib/events/types';
import { renderWithApi } from '@/test/render-with-api';
import { FindEvents } from './find-events';

const event = (id: string, name: string, open: Partial<DirectoryEvent>): DirectoryEvent => ({
  id, name, slug: id, startDate: '2027-03-01T00:00:00.000Z', endDate: '2027-03-01T00:00:00.000Z',
  timezone: 'Asia/Kolkata', venueName: null, city: 'Pune', country: 'India',
  organization: { name: 'Science Society', slug: 'science', website: null, brandColor: null, hasLogo: false },
  registrationOpen: false, abstractsOpen: false, ...open,
});
const pageOf = (...items: DirectoryEvent[]) => ({ items, total: items.length, page: 1, pageSize: 50 });

it('offers at each event only what is open', async () => {
  renderWithApi(<FindEvents />, {
    'GET events?page=1': () =>
      pageOf(
        event('a', 'Sleep congress', { registrationOpen: true }),
        event('b', 'Heart congress', { abstractsOpen: true }),
        event('c', 'Skin congress', {}),
      ),
  });
  await screen.findByText('Sleep congress');
  const links = screen
    .getAllByRole('article')
    .map((article) => within(article).getAllByRole('link').map((link) => link.getAttribute('href')));
  expect(links).toEqual([
    ['/events/science/a', '/conferences/a/register'],
    ['/events/science/b', '/author/conferences/b'],
    ['/events/science/c'],
  ]);
});

it('searches all events', async () => {
  renderWithApi(<FindEvents />, {
    'GET events?page=1': () => pageOf(event('a', 'Sleep congress', {})),
    'GET events?page=1&search=heart': () => pageOf(),
  });
  await userEvent.type(screen.getByLabelText('Search events'), 'heart{Enter}');
  expect(await screen.findByText('No events match')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /clear/i }));
  expect(await screen.findByText('Sleep congress')).toBeInTheDocument();
});
