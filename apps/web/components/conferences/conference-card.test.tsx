import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Conference } from '@/lib/conferences/types';
import { ConferenceCard } from './conference-card';

afterEach(() => vi.useRealTimers());

it.each([
  ['2027-02-27T12:00:00Z', 'Starts in 2 days'],
  ['2027-02-28T12:00:00Z', 'Starts tomorrow'],
  // Already 1 March in India.
  ['2027-02-28T19:00:00Z', 'Happening now'],
  ['2027-03-03T18:00:00Z', 'Happening now'],
  ['2027-03-03T19:00:00Z', 'Ended'],
])('at %s says "%s"', (now, label) => {
  vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
  const conference = {
    id: 'c-1', name: 'APTICON', status: 'OPEN', timezone: 'Asia/Kolkata',
    startDate: '2027-03-01T00:00:00.000Z', endDate: '2027-03-03T00:00:00.000Z',
  } as Conference;
  render(<ConferenceCard conference={conference} />);
  expect(screen.getByText(label)).toBeInTheDocument();
  expect(screen.getByText('1 March 2027 – 3 March 2027')).toBeInTheDocument();
});
