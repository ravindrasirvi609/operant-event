import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { TrackList } from './track-list';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

it('says when a track was not added, and keeps what was typed', async () => {
  renderWithApi(<TrackList conferenceId="c-1" />, {
    'GET conferences/c-1/tracks': () => [],
    'POST conferences/c-1/tracks': () => {
      throw new Error('There is a track with this name.');
    },
  });
  await userEvent.type(screen.getByLabelText('Name'), 'Surgery');
  await userEvent.click(screen.getByRole('button', { name: 'Add track' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('There is a track with this name.'));
  expect(screen.getByLabelText('Name')).toHaveValue('Surgery');
});
