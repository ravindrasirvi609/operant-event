import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PublicEventPage } from '@/lib/events/types';
import { EventPage } from './event-page';

const page: PublicEventPage = {
  organization: { name: 'APTI', slug: 'apti', website: null, brandColor: '#0a2540', hasLogo: true },
  event: {
    id: 'c-1',
    name: 'APTICON',
    slug: 'apticon',
    description: 'Annual meet',
    startDate: '2027-03-01T00:00:00.000Z',
    endDate: '2027-03-02T00:00:00.000Z',
    timezone: 'Asia/Kolkata',
    venueName: 'Town hall',
    venueAddress: null,
    city: 'Nagpur',
    country: 'India',
    website: null,
    contactEmail: null,
  },
  abstracts: { isOpen: true, closesAt: null },
  registration: {
    isOpen: true,
    closesAt: null,
    categories: [{ name: 'Student', description: null, price: '500', currency: 'INR' }],
  },
};

describe('EventPage', () => {
  it('leads to registration and abstract submission', () => {
    render(<EventPage page={page} />);
    expect(screen.getByRole('heading', { level: 1, name: 'APTICON' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/conferences/c-1/register');
    expect(screen.getByRole('link', { name: 'Submit an abstract' })).toHaveAttribute('href', '/author/conferences/c-1');
    expect(screen.getByText('Student')).toBeInTheDocument();
  });

  it('shows the days the organizer chose, also west of Greenwich', () => {
    render(<EventPage page={{ ...page, event: { ...page.event, timezone: 'America/New_York' } }} />);
    expect(screen.getByText(/1 March 2027.*2 March 2027/)).toBeInTheDocument();
  });

  it('offers nothing that is closed', () => {
    render(
      <EventPage
        page={{
          ...page,
          abstracts: { isOpen: false, closesAt: null },
          registration: { ...page.registration, isOpen: false },
        }}
      />,
    );
    expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Submit an abstract' })).not.toBeInTheDocument();
    expect(screen.getByText(/registration is not open/i)).toBeInTheDocument();
  });
});
