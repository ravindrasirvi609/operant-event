import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import LoginPage from './login/page';
import { PasswordResetConfirmForm } from './password-reset/confirm/password-reset-confirm-form';
import PasswordResetRequestPage from './password-reset/page';
import RegisterPage from './register/page';
import { VerifyEmailForm } from './verify-email/verify-email-form';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams('token=t-1'),
}));

function answerWith(status: number, message: string) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: { code: 'X', message } }, { status })));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it('says why an account could not be created', async () => {
  answerWith(409, 'An account with this email already exists.');
  render(<RegisterPage />);
  await userEvent.type(screen.getByLabelText('First name'), 'Asha');
  await userEvent.type(screen.getByLabelText('Last name'), 'Rao');
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
  await userEvent.type(screen.getByLabelText('Password'), 'long-enough-password');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists.');
  expect(push).not.toHaveBeenCalled();
});

it('says why a new password was not saved', async () => {
  answerWith(401, 'This link has expired.');
  render(<PasswordResetConfirmForm />);
  await userEvent.type(screen.getByLabelText('New password'), 'long-enough-password');
  await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('This link has expired.');
});

it('says why an email address was not verified', async () => {
  answerWith(401, 'This link has expired.');
  render(<VerifyEmailForm />);

  expect(await screen.findByRole('alert')).toHaveTextContent('This link has expired.');
});

it('does not claim that a reset link was sent when it was not', async () => {
  answerWith(429, 'Too many attempts. Please try again in 5 minutes.');
  render(<PasswordResetRequestPage />);
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
  await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts.');
  expect(screen.queryByText('Check your email')).not.toBeInTheDocument();
});

it('offers to keep an account that is waiting to be deleted', async () => {
  const fetch = vi.fn().mockImplementation(() =>
    Promise.resolve(
      Response.json(
        { code: 'ACCOUNT_DELETION_PENDING', message: 'This account will be deleted on 1 February 2027.' },
        { status: 403 },
      ),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  render(<LoginPage />);
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
  await userEvent.type(screen.getByLabelText('Password'), 'long-enough-password');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

  expect(await screen.findByText('This account will be deleted on 1 February 2027.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Keep my account' }));
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
    email: 'asha@example.com',
    password: 'long-enough-password',
    keepAccount: true,
  });
});
