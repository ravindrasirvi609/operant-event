'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormError, PasswordField, SubmitButton } from '@/components/public/auth-fields';
import { AuthShell } from '@/components/public/auth-shell';
import { MAIN_ACTION } from '@/components/public/main-action';
import { ButtonLink } from '@/components/ui/button-link';
import { apiPost } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/error-message';

// Mirrors apps/api/src/auth/dto/confirm-password-reset.dto.ts.
const confirmSchema = z.object({
  newPassword: z.string().min(10, 'Password must be at least 10 characters.'),
});

type ConfirmValues = z.infer<typeof confirmSchema>;

const LOOK = { hue: 'coral', seed: 'password-reset' } as const;

export function PasswordResetConfirmForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ConfirmValues>({ resolver: zodResolver(confirmSchema), defaultValues: { newPassword: '' } });
  const newPassword = useWatch({ control, name: 'newPassword' });

  async function onSubmit(values: ConfirmValues) {
    if (!token) {
      setSubmitError('This reset link is missing its token. Request a new one.');
      return;
    }
    setSubmitError(null);
    try {
      await apiPost('auth/password-reset/confirm', { token, newPassword: values.newPassword });
    } catch (error) {
      setSubmitError(errorMessage(error, 'Your password could not be changed. Please try again.'));
      return;
    }
    router.push('/login');
  }

  if (!token) {
    return (
      <AuthShell
        {...LOOK}
        title="This link is incomplete"
        description="Part of the address is missing. Open the link from the email again, or ask for a new one."
      >
        <ButtonLink href="/password-reset" className={MAIN_ACTION}>
          Request a new link
        </ButtonLink>
      </AuthShell>
    );
  }

  return (
    <AuthShell {...LOOK} title="Choose a new password" busy={isSubmitting}>
      <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <FormError>{submitError}</FormError>
        <PasswordField
          id="newPassword"
          label="New password"
          autoComplete="new-password"
          length={newPassword.length}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <SubmitButton busy={isSubmitting} busyLabel="Saving…">
          Save new password
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
