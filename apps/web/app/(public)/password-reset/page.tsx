'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmailField, FormError, SubmitButton } from '@/components/public/auth-fields';
import { AUTH_LINK, AuthShell } from '@/components/public/auth-shell';
import { apiPost } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/error-message';

const requestSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

type RequestValues = z.infer<typeof requestSchema>;

const LOOK = { hue: 'coral', seed: 'password-reset' } as const;

export default function PasswordResetRequestPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RequestValues>({ resolver: zodResolver(requestSchema) });

  async function onSubmit(values: RequestValues) {
    setSubmitError(null);
    try {
      // Also succeeds for an address without an account, so an error never
      // reveals whether there is one.
      await apiPost('auth/password-reset/request', values);
      setSubmitted(true);
    } catch (error) {
      setSubmitError(errorMessage(error, 'The link could not be sent. Please try again.'));
    }
  }

  if (submitted) {
    return (
      <AuthShell
        {...LOOK}
        title="Check your email"
        description="If an account exists for that email address, we've sent a password reset link."
      >
        <Link href="/login" className={AUTH_LINK}>
          Back to log in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      {...LOOK}
      title="Reset your password"
      description="Enter your email address and we'll send you a reset link."
      busy={isSubmitting}
    >
      <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <FormError>{submitError}</FormError>
        <EmailField error={errors.email?.message} {...register('email')} />
        <SubmitButton busy={isSubmitting} busyLabel="Sending…">
          Send reset link
        </SubmitButton>
      </form>
      <Link href="/login" className={AUTH_LINK}>
        Back to log in
      </Link>
    </AuthShell>
  );
}
