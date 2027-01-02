'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AccountMenu } from '@/components/shell/account-menu';
import { OrgSwitcher } from '@/components/shell/org-switcher';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import { useActiveOrganization } from '@/hooks/use-active-organization';
import { useConferenceNav } from '@/hooks/use-conference-nav';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useOrganizationCan } from '@/hooks/use-organization-can';
import {
  ALL_ORGANIZATIONS_ITEM,
  conferenceIdFromPath,
  CONFERENCES_ITEM,
  isActiveItem,
  organizationNav,
  type NavGroup,
} from '@/lib/navigation/organizer-nav';

export function AppSidebar() {
  const conferenceId = conferenceIdFromPath(usePathname());

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <OrgSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          {conferenceId ? <ConferenceMenu conferenceId={conferenceId} /> : <WorkspaceMenu />}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <AccountMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function WorkspaceMenu() {
  const { activeOrgId } = useActiveOrganization();
  const { data: currentUser } = useCurrentUser();
  const can = useOrganizationCan(activeOrgId);
  const organizationPages = activeOrgId ? organizationNav(activeOrgId, can) : [];

  return (
    <>
      <MenuGroup label={null} items={[CONFERENCES_ITEM]} />
      {organizationPages.length > 0 ? <MenuGroup label="Organization" items={organizationPages} /> : null}
      {/* Platform-wide, so it stays reachable for a Super Admin with no organization. */}
      {currentUser?.isSuperAdmin ? <MenuGroup label="Platform" items={[ALL_ORGANIZATIONS_ITEM]} /> : null}
    </>
  );
}

function ConferenceMenu({ conferenceId }: { conferenceId: string }) {
  const { groups, isPending } = useConferenceNav(conferenceId);

  return (
    <>
      <MenuGroup label={null} items={[{ ...CONFERENCES_ITEM, label: 'All conferences', icon: ArrowLeft }]} />
      {groups.map((group) => (
        <MenuGroup key={group.label ?? ''} {...group} />
      ))}
      {isPending ? (
        <SidebarGroup aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <SidebarMenuSkeleton key={index} showIcon />
          ))}
        </SidebarGroup>
      ) : null}
    </>
  );
}

function MenuGroup({ label, items }: NavGroup) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup className="py-0.5">
      {label ? <SidebarGroupLabel className="h-7">{label}</SidebarGroupLabel> : null}
      <SidebarGroupContent>
        <SidebarMenu className="gap-px">
          {items.map((item) => {
            const isActive = isActiveItem(pathname, item);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={isActive}
                  tooltip={item.label}
                  className="h-7 text-sidebar-foreground/80 max-md:h-10 data-active:[&_svg]:text-info"
                  render={
                    <Link
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setOpenMobile(false)}
                    />
                  }
                >
                  <item.icon aria-hidden="true" />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
