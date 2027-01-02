'use client';

import Link from 'next/link';
import { DeleteAccount } from '@/components/account/delete-account';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useCurrentUser } from '@/hooks/use-current-user';

const LINK = 'font-medium text-primary underline-offset-4 hover:underline';

export default function AccountPage() {
  return (
    <div className="max-w-2xl space-y-8">
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Account</h1>
        <AsyncBoundary query={useCurrentUser()}>
          {(user) => (
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-muted-foreground">Name</dt>
              <dd className="mb-2 font-medium sm:mb-0">{`${user.firstName} ${user.lastName}`}</dd>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="font-medium break-all">{user.email}</dd>
            </dl>
          )}
        </AsyncBoundary>
        <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/account/sessions" className={LINK}>
            Active sessions
          </Link>
          <Link href="/privacy" className={LINK}>
            Privacy
          </Link>
          <Link href="/terms" className={LINK}>
            Terms
          </Link>
        </p>
      </div>
      <DeleteAccount />
    </div>
  );
}
