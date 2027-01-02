'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiPost } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/error-message';

type Status = 'idle' | 'verifying' | 'success' | 'error';

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    apiPost('auth/verify-email', { token })
      .then(() => {
        if (!cancelled) setStatus('success');
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(errorMessage(reason, 'Something went wrong. Please try again.'));
          setStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 px-4 py-12 text-center">
      {status === 'idle' ? (
        <>
          <h1 className="text-xl font-semibold">Check your email</h1>
          <p className="text-sm text-muted-foreground">
            We&apos;ve sent a verification link to your email address. Click it to activate your account.
          </p>
        </>
      ) : null}
      {status === 'verifying' ? <p className="text-sm text-muted-foreground">Verifying your email…</p> : null}
      {status === 'success' ? (
        <>
          <h1 className="text-xl font-semibold">Email verified</h1>
          <p className="text-sm text-muted-foreground">Your email address has been verified.</p>
          <Button render={<Link href="/login" />}>Continue to log in</Button>
        </>
      ) : null}
      {status === 'error' ? (
        <>
          <h1 className="text-xl font-semibold">Your email was not verified</h1>
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <p className="text-sm text-muted-foreground">
            If you opened this link before, your address is already verified. Otherwise{' '}
            <Link href="/password-reset" className="underline underline-offset-4">
              reset your password
            </Link>
            : the link in that email verifies your address too.
          </p>
          <Button render={<Link href="/login" />}>Continue to log in</Button>
        </>
      ) : null}
    </div>
  );
}
