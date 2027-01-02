import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { DeleteAccount } from './delete-account';

const logOut = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/log-out', () => ({ logOut }));

afterEach(() => {
  vi.unstubAllGlobals();
  logOut.mockClear();
});

async function confirmWith(password: string) {
  await userEvent.click(screen.getByRole('button', { name: 'Delete account…' }));
  await userEvent.type(await screen.findByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
}

it('closes the account with the password and says when it is deleted', async () => {
  const sent = vi.fn();
  renderWithApi(<DeleteAccount />, {
    'POST auth/account-deletion': (body) => {
      sent(body);
      return { deletesAt: '2027-02-01T12:00:00.000Z' };
    },
  });
  await confirmWith('my-password');

  expect(await screen.findByText('Your account is closed')).toBeInTheDocument();
  expect(screen.getByText(/It is deleted on 1 Feb 2027/)).toBeInTheDocument();
  expect(sent).toHaveBeenCalledWith({ password: 'my-password' });
  await userEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(logOut).toHaveBeenCalled();
});

it('says why the account was not deleted', async () => {
  renderWithApi(<DeleteAccount />, {});
  await confirmWith('wrong');
  expect(await screen.findByRole('alert')).toHaveTextContent('No route for');
  expect(logOut).not.toHaveBeenCalled();
});
