import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/public/auth-shell';
import { PasswordResetConfirmForm } from './password-reset-confirm-form';

export const metadata: Metadata = { title: 'Choose a new password' };

export default function PasswordResetConfirmPage() {
  return (
    <Suspense fallback={<AuthShell title="Choose a new password" hue="coral" seed="password-reset" />}>
      <PasswordResetConfirmForm />
    </Suspense>
  );
}
