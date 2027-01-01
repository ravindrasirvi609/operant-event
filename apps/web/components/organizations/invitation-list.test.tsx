import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { InvitationList } from './invitation-list';

const invitation = {
  id: 'm-1',
  invitedAt: '2027-01-01T10:00:00.000Z',
  organization: { id: 'o-1', name: 'APTICON' },
  roles: ['Track Chair'],
};

describe('InvitationList', () => {
  it.each(['accept', 'decline'])('lets the user %s an invitation', async (answer) => {
    let pending = [invitation];
    const route = `POST organizations/invitations/m-1/${answer}`;
    const calls = renderWithApi(<InvitationList />, {
      'GET organizations/invitations': () => pending,
      [route]: () => {
        pending = [];
      },
    });
    expect(await screen.findByText('APTICON')).toBeInTheDocument();
    expect(screen.getByText(/Track Chair/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(answer, 'i') }));

    await waitFor(() => expect(calls).toContain(route));
    expect(await screen.findByText(/no pending invitations/i)).toBeInTheDocument();
  });

  it('shows why an invitation could not be accepted', async () => {
    renderWithApi(<InvitationList />, { 'GET organizations/invitations': () => [invitation] });
    await userEvent.click(await screen.findByRole('button', { name: /accept/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/No route/);
  });
});
