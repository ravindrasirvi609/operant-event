import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Page } from '@/lib/api/page';
import type { DirectoryEvent } from '@/lib/events/types';
import { EventDirectory, readFilter } from './event-directory';

const NO_FILTER = { search: '', page: 1, past: 1 };

function event(name: string, over: Partial<DirectoryEvent> = {}): DirectoryEvent {
  const slug = name.toLowerCase();
  return {
    id: slug,
    name,
    slug,
    startDate: '2099-03-01T00:00:00.000Z',
    endDate: '2099-03-02T00:00:00.000Z',
    timezone: 'Asia/Kolkata',
    city: 'Pune',
    country: 'India',
    venueName: null,
    organization: { name: 'APTI', slug: 'apti', website: null, brandColor: null, hasLogo: false },
    registrationOpen: false,
    abstractsOpen: false,
    ...over,
  };
}
const pageOf = (items: DirectoryEvent[], rest: Partial<Page<DirectoryEvent>> = {}): Page<DirectoryEvent> => ({
  items,
  total: items.length,
  page: 1,
  pageSize: 50,
  ...rest,
});

describe('EventDirectory', () => {
  it('shows events to come and past ones, with their organizer', () => {
    render(
      <EventDirectory
        filter={NO_FILTER}
        upcoming={pageOf([event('Apticon', { registrationOpen: true })])}
        past={pageOf([event('Oldcon', { startDate: '2020-01-01T00:00:00.000Z', endDate: '2020-01-02T00:00:00.000Z' })])}
      />,
    );
    const next = screen.getByRole('link', { name: /Apticon/ });
    expect(next).toHaveAttribute('href', '/events/apti/apticon');
    expect(next).toHaveTextContent('Organized by APTI');
    expect(next).toHaveTextContent('Registration open');
    expect(next).not.toHaveTextContent('Abstracts open');
    expect(screen.getByRole('link', { name: /Oldcon/ })).toHaveAttribute('href', '/events/apti/oldcon');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('says so when there are no events, and when none match', () => {
    const { rerender } = render(<EventDirectory filter={NO_FILTER} upcoming={pageOf([])} past={pageOf([])} />);
    expect(screen.getByText(/No events announced yet/)).toBeInTheDocument();
    rerender(<EventDirectory filter={{ ...NO_FILTER, search: 'delhi' }} upcoming={pageOf([])} past={pageOf([])} />);
    expect(screen.getByText('No events match “delhi”')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Show all events' })).toHaveAttribute('href', '/events');
  });

  it('pages each list by itself and keeps the search', () => {
    render(
      <EventDirectory
        filter={{ search: 'pune', page: 2, past: 1 }}
        upcoming={pageOf([event('Apticon')], { total: 120, page: 2 })}
        past={pageOf([event('Oldcon')], { total: 60 })}
      />,
    );
    const upcoming = within(screen.getByRole('navigation', { name: 'Pages of events coming up' }));
    expect(upcoming.getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '/events?search=pune');
    expect(upcoming.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/events?search=pune&page=3');
    const past = within(screen.getByRole('navigation', { name: 'Pages of past events' }));
    expect(past.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/events?search=pune&page=2&past=2');
  });

  it('leads back from a page past the end', () => {
    const upcoming = pageOf([], { total: 3, page: 9 });
    render(<EventDirectory filter={{ ...NO_FILTER, page: 9 }} upcoming={upcoming} past={pageOf([])} />);
    expect(screen.getByText('No events on this page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '/events');
    expect(screen.queryByRole('link', { name: 'Next' })).not.toBeInTheDocument();
  });
});

describe('readFilter', () => {
  it('reads the address, and leaves out what makes no sense', () => {
    expect(readFilter({ search: ' pune ', page: '2', past: '3' })).toEqual({ search: 'pune', page: 2, past: 3 });
    expect(readFilter({ search: ['a', 'b'], page: '-1', past: '1e9' })).toEqual({ search: 'a', page: 1, past: 1 });
    expect(readFilter({})).toEqual(NO_FILTER);
  });
});
