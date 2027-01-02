import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/public/auth-shell';
import { VerifyEmailForm } from './verify-email-form';

export const metadata: Metadata = { title: 'Verify your email' };

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthShell title="Verifying your email…" hue="mint" seed="verify-email" />}>
      <VerifyEmailForm />
    </Suspense>
  );
}
