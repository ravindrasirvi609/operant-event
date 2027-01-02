import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { MembersInvitePanel } from './members-invite-panel';

it('is ready for the next person after an invitation', async () => {
  renderWithApi(<MembersInvitePanel organizationId="o-1" />, {
    'GET organizations/o-1/roles': () => [{ id: 'r-1', name: 'Organization Admin', limit: 'NONE' }],
    'POST organizations/o-1/members': () => null,
  });
  await userEvent.type(screen.getByLabelText('First name'), 'Asha');
  await userEvent.type(screen.getByLabelText('Last name'), 'Rao');
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
  await userEvent.click(await screen.findByLabelText('Organization Admin'));
  await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Invitation sent to asha@example.com.');
  expect(screen.getByLabelText('Email')).toHaveValue('');
  expect(screen.getByLabelText('Organization Admin')).not.toBeChecked();
});
