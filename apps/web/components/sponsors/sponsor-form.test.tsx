import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { SponsorForm } from './sponsor-form';

it('clears the fields that were emptied', async () => {
  const save = vi.fn();
  renderWithApi(
    <SponsorForm
      conferenceId="c-1"
      sponsor={{
        id: 's-1', conferenceId: 'c-1', name: 'Acme', tier: 'GOLD', contactName: 'Jo', contactEmail: null,
        website: 'https://acme.example', notes: null, paymentStatus: 'PENDING', logoFileId: null,
      }}
    />,
    { 'PATCH conferences/c-1/sponsors/s-1': save },
  );
  expect(screen.getByLabelText('Sponsorship tier')).toHaveTextContent('Gold');
  await userEvent.clear(screen.getByLabelText(/website/i));
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      name: 'Acme', tier: 'GOLD', contactName: 'Jo', contactEmail: null, website: null, notes: null,
    }),
  );
});
