import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { BrandingForm } from './branding-form';

it('uploads the logo, then saves it', async () => {
  const organization = { id: 'o-1', slug: 'apti', logoFileId: null, brandColor: null };
  const calls = renderWithApi(<BrandingForm organization={organization} />, {
    'POST files': () => ({ id: 'f-1' }),
    'PATCH organizations/o-1': () => organization,
  });
  await userEvent.upload(screen.getByLabelText(/logo/i), new File(['x'], 'logo.png', { type: 'image/png' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save branding' }));
  await waitFor(() => expect(calls).toEqual(['POST files', 'PATCH organizations/o-1']));
  expect(await screen.findByText('Saved.')).toBeInTheDocument();
});
