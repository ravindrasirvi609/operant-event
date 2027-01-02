'use client';

import { CalendarDays, ChevronsUpDown, ClipboardCheck, LogOut, Mic2, Monitor, Ticket } from 'lucide-react';
import { useTheme } from 'next-themes';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSkeleton } from '@/components/ui/sidebar';
import { useCurrentUser } from '@/hooks/use-current-user';

export function AccountMenu() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { data: user, isPending } = useCurrentUser();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  if (isPending) {
    return <SidebarMenuSkeleton showIcon />;
  }

  // Logging out must stay possible even when the profile could not be loaded.
  const name = user ? `${user.firstName} ${user.lastName}`.trim() || user.email : 'Your account';

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label={`Account: ${name}`} />}>
            <Avatar>
              <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            <span className="grid flex-1 text-left leading-tight">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
            </span>
            <ChevronsUpDown className="ml-auto" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="min-w-60">
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href="/my-events" />}>
                <CalendarDays /> My events
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/registrations" />}>
                <Ticket /> My registrations
              </DropdownMenuItem>
              {user?.isReviewer ? (
                <DropdownMenuItem render={<Link href="/my-reviews" />}>
                  <ClipboardCheck /> My reviews
                </DropdownMenuItem>
              ) : null}
              {user?.isSpeaker ? (
                <DropdownMenuItem render={<Link href="/my-talks" />}>
                  <Mic2 /> My talks
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem render={<Link href="/account/sessions" />}>
                <Monitor /> Active sessions
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Appearance</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={theme ?? 'light'} onValueChange={setTheme}>
                <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system">Match device</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
