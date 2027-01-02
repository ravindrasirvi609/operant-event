import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { MyTalks } from './my-talks';

const talks = {
  id: 's-1', name: 'Asha Rao', designation: 'Professor', institution: null, country: null, bio: null,
  conference: {
    id: 'c-1', name: 'Sleep congress', slug: 'sleep', startDate: '2027-03-01T00:00:00.000Z', endDate: '2027-03-01T00:00:00.000Z',
    timezone: 'Asia/Kolkata', venueName: null, city: null, country: null, organization: { name: 'Society', slug: 's', brandColor: null },
  },
  sessions: [
    {
      id: 'p-1', title: 'Opening', room: 'Hall A', startTime: '2027-03-01T04:30:00.000Z', endTime: '2027-03-01T06:00:00.000Z',
      roles: ['KEYNOTE'],
      talks: [{ id: 't-1', title: 'Why we sleep', startTime: '2027-03-01T04:30:00.000Z', endTime: '2027-03-01T05:00:00.000Z' }],
    },
  ],
};

it('shows sessions on the clock of the event and saves the profile', async () => {
  const calls = renderWithApi(<MyTalks />, { 'GET my-talks': () => [talks], 'PATCH my-talks/s-1': () => ({}) });
  expect(await screen.findByText('10:00 – 11:30')).toBeInTheDocument();
  expect(screen.getByText('Keynote')).toBeInTheDocument();
  expect(screen.getByText('Why we sleep')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Edit your profile for Sleep congress' }));
  await userEvent.type(await screen.findByLabelText('Bio'), 'Studies sleep.');
  await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
  await waitFor(() => expect(calls).toContain('PATCH my-talks/s-1'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
