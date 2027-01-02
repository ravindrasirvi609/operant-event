'use client';

import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Logo } from '@/components/branding/logo';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useOrganizations } from '@/hooks/use-organizations';
import { cn } from '@/lib/utils';

/**
 * Around the pages about the person who is signed in, whatever they are at an
 * event: attendee, author, reviewer or speaker. None of these pages belong to
 * an organization, so there is no organization switcher.
 */
export function PersonalShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user } = useCurrentUser();
  const { data: organizations } = useOrganizations();
  const links = [
    { href: '/my-events', label: 'My events' },
    { href: '/registrations', label: 'Registrations' },
    { href: '/my-abstracts', label: 'Abstracts' },
    ...(user?.isReviewer ? [{ href: '/my-reviews', label: 'Reviews' }] : []),
    ...(user?.isSpeaker ? [{ href: '/my-talks', label: 'Talks' }] : []),
    { href: '/certificates', label: 'Certificates' },
  ];

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 px-4 md:flex-nowrap md:px-6">
          <Link href="/my-events" aria-label="Operant Event, my events" className="py-3">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-1 md:order-last">
            <ButtonLink href="/" variant="outline" size="sm">
              {organizations?.length ? 'Organizer workspace' : 'Find events'}
            </ButtonLink>
            <Button variant="ghost" size="icon-sm" aria-label="Log out" onClick={handleLogout}>
              <LogOut aria-hidden="true" />
            </Button>
          </div>
          <nav aria-label="Your pages" className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 md:mx-0 md:w-auto md:px-0">
            <ul className="flex gap-5 text-sm">
              {links.map(({ href, label }) => {
                const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={cn(
                        'block border-b-2 py-3 whitespace-nowrap md:py-4',
                        isCurrent
                          ? 'border-primary font-medium'
                          : 'border-transparent text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
    </div>
  );
}
