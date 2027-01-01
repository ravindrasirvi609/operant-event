import type { ReactNode } from 'react';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { InvitationsLink } from '@/components/organizations/invitations-link';
import { AppSidebar } from '@/components/shell/app-sidebar';
import { PageBreadcrumb } from '@/components/shell/page-breadcrumb';
import { QuickSearch } from '@/components/shell/quick-search';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';

interface AppShellProps {
  children: ReactNode;
  /** Whether the menu was left open on the last visit. */
  defaultOpen?: boolean;
}

/** `<NotificationBell>` lives here, not per-page — its 30s poll (see useNotifications) must run exactly once regardless of navigation. */
export function AppShell({ children, defaultOpen = true }: AppShellProps) {
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AppSidebar />
      {/* A flex child only shrinks below its content with min-w-0; without it wide tables push the page sideways. */}
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 md:px-6">
          <SidebarTrigger className="-ml-1 max-md:size-9" />
          <PageBreadcrumb />
          <InvitationsLink />
          <QuickSearch />
          <NotificationBell />
        </header>
        <div id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none md:px-6 md:py-8">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
