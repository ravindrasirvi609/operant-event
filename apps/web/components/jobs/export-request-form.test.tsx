import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { ExportRequestForm } from './export-request-form';

it('offers only the data the member may see', async () => {
  const user = userEvent.setup();
  renderWithApi(<ExportRequestForm conferenceId="c-1" />, {
    'GET conferences/c-1/my-permissions': () => ['export.manage', 'registration.read', 'payment.manage'],
    'GET conferences/c-1/exports': () => [],
  });

  await user.click(await screen.findByRole('combobox', { name: 'What to export' }));

  const options = await screen.findAllByRole('option');
  expect(options.map(({ textContent }) => textContent)).toEqual(['Registrations', 'Payments']);
});
