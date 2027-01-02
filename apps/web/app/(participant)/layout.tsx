'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/branding/logo';
import { Button } from '@/components/ui/button';

/**
 * Its own light layout, same reasoning as `(author)`/`(reviewer)`:
 * `RegistrationsController`/`OrdersController`/the owner-facing payment
 * and invoice routes all run `JwtAuthGuard` only — a registrant with no
 * organization membership still needs this UI to work, so it never
 * inherits the org-switcher shell.
 */
export default function ParticipantLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-6 text-sm">
          <Logo />
          <Link href="/registrations" className="hover:underline">
            My registrations
          </Link>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout}>
          Log out
        </Button>
      </header>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
