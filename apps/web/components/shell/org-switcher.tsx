'use client';

import { ChevronsUpDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { LogoMark } from '@/components/branding/logo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useActiveOrganization } from '@/hooks/use-active-organization';
import { useOrganizations } from '@/hooks/use-organizations';

export function OrgSwitcher() {
  const router = useRouter();
  const { data: organizations = [] } = useOrganizations();
  const { activeOrgId, setActiveOrganization } = useActiveOrganization();
  const active = organizations.find((organization) => organization.id === activeOrgId);

  const mark = active ? (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground">
      {active.name.charAt(0).toUpperCase()}
    </span>
  ) : (
    <LogoMark className="size-8" />
  );
  const name = (
    <span className="grid flex-1 text-left leading-tight">
      <span className="truncate font-medium">{active?.name ?? 'Operant Event'}</span>
      {active ? <span className="truncate text-xs text-muted-foreground">Operant Event</span> : null}
    </span>
  );

  if (organizations.length < 2 && (active || organizations.length === 0)) {
    return (
      <div className="flex h-12 items-center gap-2 overflow-hidden p-2 text-sm group-data-[collapsible=icon]:p-0">
        {mark}
        {name}
      </div>
    );
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" aria-label={`Organization: ${active?.name ?? 'choose one'}`} />}
          >
            {mark}
            {name}
            <ChevronsUpDown className="ml-auto" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Organizations</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={activeOrgId ?? ''}
                onValueChange={(organizationId: string) => {
                  if (organizationId === activeOrgId) {
                    return;
                  }
                  setActiveOrganization(organizationId);
                  // The open page may belong to the organization being left.
                  router.push('/');
                }}
              >
                {organizations.map((organization) => (
                  <DropdownMenuRadioItem key={organization.id} value={organization.id} closeOnClick>
                    {organization.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
