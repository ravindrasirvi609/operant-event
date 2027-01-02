'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { useConference } from '@/hooks/use-conferences';
import { conferenceIdFromPath, conferenceNav, findActiveItem, organizationNav } from '@/lib/navigation/organizer-nav';

const PAGE_NAMES: Record<string, string> = {
  '/': 'Conferences',
  '/conferences/new': 'New conference',
  '/organizations': 'All organizations',
  '/organizations/new': 'New organization',
  '/notifications': 'Notifications',
  '/invitations': 'Invitations',
  '/account': 'Account',
  '/account/sessions': 'Active sessions',
};

type Crumb = { label: string; href?: string };

function useCrumbs(): Crumb[] {
  const pathname = usePathname();
  const conferenceId = conferenceIdFromPath(pathname);
  const { data: conference } = useConference(conferenceId ?? '');

  if (conferenceId) {
    const pages = conferenceNav(conferenceId, () => true).flatMap((group) => group.items);
    const page = findActiveItem(pathname, pages);
    const home = `/conferences/${conferenceId}`;
    return [
      { label: 'Conferences', href: '/' },
      { label: conference?.name ?? 'Conference', href: home },
      ...(page && page.href !== home ? [{ label: page.label, href: page.href }] : []),
    ];
  }

  const organizationId = /^\/organizations\/([^/]+)\//.exec(pathname)?.[1];
  const organizationPage = organizationId && findActiveItem(pathname, organizationNav(organizationId, () => true));
  const label = PAGE_NAMES[pathname] ?? (organizationPage ? organizationPage.label : undefined);
  return label ? [{ label, href: pathname }] : [];
}

/** On a phone only the last step is shown; the menu button covers the rest. */
export function PageBreadcrumb() {
  const pathname = usePathname();
  const crumbs = useCrumbs();

  return (
    <Breadcrumb className="min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map(({ label, href }, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={href}>
              {index > 0 ? <BreadcrumbSeparator className="max-md:hidden" /> : null}
              <BreadcrumbItem className={isLast ? 'min-w-0' : 'min-w-0 max-md:hidden'}>
                {href === pathname ? (
                  <BreadcrumbPage className="truncate">{label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink className="max-w-64 truncate" render={<Link href={href ?? '/'} />}>
                    {label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
