'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FormError } from '@/components/public/auth-fields';
import { AUTH_LINK, AuthShell } from '@/components/public/auth-shell';
import { MAIN_ACTION } from '@/components/public/main-action';
import { ButtonLink } from '@/components/ui/button-link';
import { apiPost } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/error-message';

type Status = 'idle' | 'verifying' | 'success' | 'error';

const LOOK = { hue: 'mint', seed: 'verify-email' } as const;

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'idle');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    apiPost('auth/verify-email', { token })
      .then(() => {
        if (!cancelled) setStatus('success');
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setProblem(errorMessage(error, 'Something went wrong. Please try again.'));
          setStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  switch (status) {
    case 'idle':
      return (
        <AuthShell
          {...LOOK}
          title="Check your email"
          description="We've sent a verification link to your email address. Open it to activate your account."
        >
          <Link href="/login" className={AUTH_LINK}>
            Back to log in
          </Link>
        </AuthShell>
      );
    case 'verifying':
      return <AuthShell {...LOOK} title="Verifying your email…" busy />;
    case 'success':
      return (
        <AuthShell {...LOOK} title="You're in" description="Your email address has been verified.">
          <ButtonLink href="/login" className={MAIN_ACTION}>
            Continue to log in
          </ButtonLink>
        </AuthShell>
      );
    case 'error':
      return (
        <AuthShell {...LOOK} hue="coral" title="Your email was not verified">
          <FormError>{problem}</FormError>
          <p className="text-pretty text-muted-foreground">
            If you opened this link before, your address is already verified. Otherwise{' '}
            <Link href="/password-reset" className="font-medium text-primary underline underline-offset-4">
              reset your password
            </Link>
            : the link in that email verifies your address too.
          </p>
          <ButtonLink href="/login" className={MAIN_ACTION}>
            Continue to log in
          </ButtonLink>
        </AuthShell>
      );
  }
}
