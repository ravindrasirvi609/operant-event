"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  EmailField,
  FormError,
  PasswordField,
  SubmitButton,
} from "@/components/public/auth-fields";
import { AUTH_LINK, AuthShell } from "@/components/public/auth-shell";
import { apiGet } from "@/lib/api/client";
import { hasPermission, PERMISSIONS } from "@/lib/api/permissions";
import type { MyOrganization } from "@/lib/organizations/types";
import { safeReturnTo } from "@/lib/auth/safe-return-to";

// -----------------------------------------------------------------------------
// Login schema
// -----------------------------------------------------------------------------

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type LoginValues = z.infer<typeof loginSchema>;

// -----------------------------------------------------------------------------
// User information returned by /auth/me
// -----------------------------------------------------------------------------

interface CurrentUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isSuperAdmin: boolean;
  isReviewer: boolean;
}

// -----------------------------------------------------------------------------
// Login form
// -----------------------------------------------------------------------------

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [submitError, setSubmitError] = useState<string | null>(null);
  // Set while the account they logged in to is waiting to be deleted.
  const [deletionNotice, setDeletionNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  // Decide where the authenticated user should go.
  async function redirectAfterLogin(currentUser: CurrentUser) {
    // 1. Return to the page that originally required login.
    const returnTo = safeReturnTo(searchParams.get("returnTo"));

    if (returnTo) {
      router.replace(returnTo);
      router.refresh();
      return;
    }

    // 2. Super Admin
    if (currentUser.isSuperAdmin) {
      router.replace("/organizations");
      router.refresh();
      return;
    }

    // 3. People who run an organization start in its workspace.
    let runsOrganization = false;

    try {
      const organizations = await apiGet<MyOrganization[]>("organizations/me");

      runsOrganization = organizations.some(({ permissions }) =>
        hasPermission(permissions, PERMISSIONS.CONFERENCE_CREATE),
      );
    } catch {
      runsOrganization = false;
    }

    if (runsOrganization) {
      router.replace("/");
      router.refresh();
      return;
    }

    // 4. Everybody else is an attendee, author, reviewer, speaker or volunteer,
    // often several at once. Team pages are one click away from there.
    router.replace("/my-events");
    router.refresh();
  }

  // Submit login
  async function logIn(values: LoginValues, keepAccount?: boolean) {
    setSubmitError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...values, keepAccount }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({
          message: "Login failed.",
        }));

        if (body.code === "ACCOUNT_DELETION_PENDING") {
          setDeletionNotice(body.message);
          return;
        }

        setSubmitError(body.message ?? "Login failed.");
        return;
      }

      try {
        const currentUser = await apiGet<CurrentUser>("auth/me");
        await redirectAfterLogin(currentUser);
      } catch {
        setSubmitError(
          "Unable to load your account information. Please try again.",
        );
      }
    } catch {
      setSubmitError("Unable to connect to the server. Please try again.");
    }
  }

  if (deletionNotice) {
    return (
      <AuthShell
        title="Keep your account?"
        description={deletionNotice}
        hue="blue"
        seed="submit-review-show-up"
        busy={isSubmitting}
      >
        <form
          method="post"
          onSubmit={handleSubmit((values) => logIn(values, true))}
          className="space-y-6"
        >
          <FormError>{submitError}</FormError>
          <SubmitButton busy={isSubmitting} busyLabel="One moment…">
            Keep my account
          </SubmitButton>
        </form>
        <button
          type="button"
          className={`${AUTH_LINK} w-fit`}
          onClick={() => {
            reset();
            setSubmitError(null);
            setDeletionNotice(null);
          }}
        >
          Leave it closed
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Log in to submit, review, register or run your event."
      hue="blue"
      seed="submit-review-show-up"
      busy={isSubmitting}
      slogan={
        <>
          Submit.
          <br />
          Review.
          <br />
          Show up.
        </>
      }
    >
      <form method="post" onSubmit={handleSubmit((values) => logIn(values))} className="space-y-6" noValidate>
        <FormError>{submitError}</FormError>
        <EmailField error={errors.email?.message} {...register("email")} />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <SubmitButton busy={isSubmitting} busyLabel="Logging in…">
          Log in
        </SubmitButton>
      </form>

      <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
        <Link href="/register" className={AUTH_LINK}>
          Create an account
        </Link>
        <Link href="/password-reset" className={AUTH_LINK}>
          Forgot password?
        </Link>
      </div>
    </AuthShell>
  );
}

// -----------------------------------------------------------------------------
// Page wrapper: useSearchParams requires a Suspense boundary for prerendering.
// -----------------------------------------------------------------------------

export default function LoginPage() {
  return (
    <Suspense
      fallback={<AuthShell title="Welcome back" hue="blue" seed="submit-review-show-up" />}
    >
      <LoginForm />
    </Suspense>
  );
}
