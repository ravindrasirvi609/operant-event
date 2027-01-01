'use client';

import Link from 'next/link';
import { useInvitations } from '@/hooks/use-invitations';

/** Header reminder; renders nothing when there is nothing to answer. */
export function InvitationsLink() {
  const count = useInvitations().data?.length ?? 0;
  if (count === 0) {
    return null;
  }
  return (
    <Link href="/invitations" className="rounded-lg bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground">
      {count === 1 ? '1 invitation' : `${count} invitations`}
    </Link>
  );
}
