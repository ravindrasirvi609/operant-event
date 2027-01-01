import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/shell/app-shell';
import { getSession } from '@/lib/auth/session';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session.isAuthenticated) {
    redirect('/login');
  }

  // Set by the sidebar itself when it is opened or closed.
  const sidebarState = (await cookies()).get('sidebar_state')?.value;
  return <AppShell defaultOpen={sidebarState !== 'false'}>{children}</AppShell>;
}
