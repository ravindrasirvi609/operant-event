'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { EmailField, FormError, PasswordField, SubmitButton, TextField } from '@/components/public/auth-fields';
import { AUTH_LINK, AuthShell } from '@/components/public/auth-shell';
import { NameBadge } from '@/components/public/name-badge';
import { apiPost } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/error-message';

// Mirrors apps/api/src/auth/dto/register.dto.ts exactly.
const registerSchema = z.object({
  firstName: z.string().min(1, 'Enter your first name.'),
  lastName: z.string().min(1, 'Enter your last name.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(10, 'Password must be at least 10 characters.'),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '' },
  });
  const [firstName, lastName, password] = useWatch({ control, name: ['firstName', 'lastName', 'password'] });
  const name = `${firstName} ${lastName}`.trim() || 'Your name here';

  async function onSubmit(values: RegisterValues) {
    setSubmitError(null);
    try {
      await apiPost('auth/register', values);
    } catch (error) {
      setSubmitError(errorMessage(error, 'Your account could not be created. Please try again.'));
      return;
    }
    // Registration never auto-logs in — apps/api issues a verification
    // email as a separate step, matching AuthService.register's return
    // shape (no tokens).
    router.push('/verify-email');
  }

  return (
    <AuthShell
      title="Get your badge"
      description="One account for every event: submit, review, register and collect certificates."
      hue="violet"
      seed={name}
      busy={isSubmitting}
      panel={<NameBadge name={name} />}
    >
      <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <FormError>{submitError}</FormError>
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
          <TextField
            id="firstName"
            label="First name"
            autoComplete="given-name"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <TextField
            id="lastName"
            label="Last name"
            autoComplete="family-name"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>
        <EmailField error={errors.email?.message} {...register('email')} />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          length={password.length}
          error={errors.password?.message}
          {...register('password')}
        />
        <SubmitButton busy={isSubmitting} busyLabel="Creating account…">
          Create account
        </SubmitButton>
        <p className="text-sm text-muted-foreground">
          By creating an account you agree to the{' '}
          <Link href="/terms" className="underline underline-offset-4">
            terms
          </Link>
          . What we do with your data is on the{' '}
          <Link href="/privacy" className="underline underline-offset-4">
            privacy page
          </Link>
          .
        </p>
      </form>
      <p className="text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className={AUTH_LINK}>
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
