import { screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { PersonalShell } from './personal-shell';

vi.mock('next/navigation', () => ({
  usePathname: () => '/my-reviews/r-1',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const links = () => within(screen.getByRole('navigation', { name: 'Your pages' })).getAllByRole('link');

it('offers the pages that fit the person', async () => {
  renderWithApi(<PersonalShell>page</PersonalShell>, {
    'GET auth/me': () => ({ id: 'u-1', isReviewer: true, isSpeaker: true }),
    'GET organizations/me': () => [{ id: 'o-1', name: 'Society' }],
  });
  await waitFor(() =>
    expect(links().map((link) => link.textContent)).toEqual([
      'My events', 'Registrations', 'Abstracts', 'Reviews', 'Talks', 'Certificates',
    ]),
  );
  expect(screen.getByRole('link', { name: 'Reviews' })).toHaveAttribute('aria-current', 'page');
  expect(await screen.findByRole('link', { name: 'Organizer workspace' })).toBeInTheDocument();
});

it('leaves out reviews, talks and the workspace for an attendee', async () => {
  renderWithApi(<PersonalShell>page</PersonalShell>, {
    'GET auth/me': () => ({ id: 'u-1', isReviewer: false, isSpeaker: false }),
    'GET organizations/me': () => [],
  });
  expect(links().map((link) => link.textContent)).toEqual(['My events', 'Registrations', 'Abstracts', 'Certificates']);
  expect(screen.getByRole('link', { name: 'Find events' })).toHaveAttribute('href', '/');
});
