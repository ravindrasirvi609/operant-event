import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { SpeakerRoster } from './speaker-roster';

const speaker = (id: string, name: string, email: string | null, userId: string | null) => ({
  id, name, email, userId, conferenceId: 'c-1', designation: null, institution: null, bio: null, photoFileId: null, country: null,
});

it('says which speakers can see their sessions, and refuses a mistyped address', async () => {
  const calls = renderWithApi(<SpeakerRoster conferenceId="c-1" />, {
    'GET conferences/c-1/speakers': () => [
      speaker('s-1', 'Asha', 'asha@example.com', 'u-1'),
      speaker('s-2', 'Binu', 'binu@example.com', null),
      speaker('s-3', 'Chitra', null, null),
    ],
  });
  const items = await screen.findAllByRole('listitem');
  expect(within(items[0]).getByText('Has an account')).toBeInTheDocument();
  expect(within(items[1]).getByText('No confirmed account yet')).toBeInTheDocument();
  expect(within(items[2]).getByText('No email')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Name'), 'Dev');
  await userEvent.type(screen.getByLabelText('Email (optional)'), 'dev@');
  await userEvent.click(screen.getByRole('button', { name: 'Add speaker' }));
  expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
  expect(calls).not.toContain('POST conferences/c-1/speakers');
});
