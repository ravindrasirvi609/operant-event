import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import AccountSessionsPage from './page';

it('says so when a session could not be ended', async () => {
  renderWithApi(<AccountSessionsPage />, {
    'GET auth/sessions': () => [{ id: 's-1', userAgent: 'Firefox', ipAddress: null, createdAt: '2027-01-01T10:00:00Z' }],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
});
