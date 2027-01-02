import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { MembersList } from './members-list';

const role = { id: 'r-1', organizationId: null, name: 'Organization Admin', description: null, isSystem: true };
const member = (id: string, firstName: string, status: string, joinedAt: string | null = '2027-01-01T10:00:00.000Z') => ({
  id: `m-${id}`,
  userId: `u-${id}`,
  status,
  joinedAt,
  user: { id: `u-${id}`, email: `${firstName.toLowerCase()}@example.com`, firstName, lastName: 'Rao' },
  roles: [{ role, scopes: [] }],
});

function renderMembers(...members: ReturnType<typeof member>[]) {
  return renderWithApi(<MembersList organizationId="o-1" />, {
    'GET organizations/o-1/members': () => members,
    'GET organizations/o-1/roles': () => [{ ...role, limit: 'NONE' }],
    'GET auth/me': () => ({ id: 'u-me' }),
    'PATCH organizations/o-1/members/m-1': () => null,
    'POST organizations/o-1/members': () => null,
  });
}
const row = async (name: RegExp) => within(await screen.findByRole('row', { name }));

it('asks before it deactivates someone', async () => {
  const calls = renderMembers(member('1', 'Asha', 'ACTIVE'));
  await userEvent.click((await row(/Asha/)).getByRole('button', { name: 'Deactivate' }));
  const dialog = await screen.findByRole('dialog', { name: 'Deactivate Asha Rao?' });
  expect(calls).not.toContain('PATCH organizations/o-1/members/m-1');

  await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
  await waitFor(() => expect(calls).toContain('PATCH organizations/o-1/members/m-1'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('does not let people deactivate themselves', async () => {
  renderMembers(member('me', 'Asha', 'ACTIVE'));
  expect(await screen.findByText('(You)')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Deactivate' })).toBeDisabled();
});

it('sends an invitation again, or cancels it', async () => {
  const calls = renderMembers(member('1', 'Asha', 'INVITED', null));
  const asha = await row(/Asha/);
  expect(asha.getByText('Invited')).toBeInTheDocument();
  expect(asha.queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument();

  await userEvent.click(asha.getByRole('button', { name: 'Send again' }));
  expect(await screen.findByText('Invitation sent again.')).toBeInTheDocument();
  expect(calls).toContain('POST organizations/o-1/members');

  await userEvent.click(asha.getByRole('button', { name: 'Cancel invitation' }));
  await waitFor(() => expect(calls).toContain('PATCH organizations/o-1/members/m-1'));
});

it('reactivates only people who had joined', async () => {
  renderMembers(member('1', 'Asha', 'DEACTIVATED'), member('2', 'Ravi', 'DEACTIVATED', null));
  expect((await row(/Asha/)).getByRole('button', { name: 'Reactivate' })).toBeEnabled();
  expect((await row(/Ravi/)).queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument();
});
