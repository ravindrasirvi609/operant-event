'use client';

import { Building2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ChangePlanDialog } from '@/components/organizations/change-plan-dialog';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useAllOrganizations, useUpdateOrganizationStatus } from '@/hooks/use-organizations';
import { formatDate } from '@/lib/format/date';
import { hasEnded, PLAN_NAMES } from '@/lib/organizations/plan';
import type { OrganizationWithMemberCount } from '@/lib/organizations/types';
import { useActiveOrganization } from '@/hooks/use-active-organization';

function StatusBadge({ status }: { status: OrganizationWithMemberCount['status'] }) {
  if (status === 'ACTIVE') return <Badge>Active</Badge>;
  if (status === 'SUSPENDED') return <Badge variant="destructive">Suspended</Badge>;
  return <Badge variant="secondary">Archived</Badge>;
}

function PlanCell({ organization: { plan, planExpiresAt } }: { organization: OrganizationWithMemberCount }) {
  return (
    <>
      {PLAN_NAMES[plan]}
      {planExpiresAt ? (
        <span className={hasEnded(planExpiresAt) ? 'block text-xs text-destructive' : 'block text-xs text-muted-foreground'}>
          {hasEnded(planExpiresAt) ? 'ended' : 'until'} {formatDate(planExpiresAt)}
        </span>
      ) : null}
    </>
  );
}

function OrganizationsTable({ organizations }: { organizations: OrganizationWithMemberCount[] }) {
  const updateStatus = useUpdateOrganizationStatus();
  const { setActiveOrganization } = useActiveOrganization();
  const [planTarget, setPlanTarget] = useState<OrganizationWithMemberCount | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<OrganizationWithMemberCount | null>(null);

  function activate(organizationId: string) {
    updateStatus.mutate({ organizationId, status: 'ACTIVE' });
  }

  function confirmSuspend() {
    if (!suspendTarget) return;
    updateStatus.mutate(
      { organizationId: suspendTarget.id, status: 'SUSPENDED' },
      { onSuccess: () => setSuspendTarget(null) },
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 pr-4">Organization</th>
              <th className="py-1 pr-4">Slug</th>
              <th className="py-1 pr-4">Status</th>
              <th className="py-1 pr-4">Plan</th>
              <th className="py-1 pr-4">Members</th>
              <th className="py-1 pr-4">Contact</th>
              <th className="py-1 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {organizations.map((org) => (
              <tr key={org.id} className="border-t">
                <td className="py-2 pr-4 font-medium">
                  <Link
                    href={`/organizations/${org.id}/settings`}
                    onClick={() => setActiveOrganization(org.id)}
                    className="underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {org.name}
                  </Link>
                </td>
                <td className="py-2 pr-4 font-mono text-xs text-muted-foreground">{org.slug}</td>
                <td className="py-2 pr-4">
                  <StatusBadge status={org.status} />
                </td>
                <td className="py-2 pr-4 whitespace-nowrap">
                  <PlanCell organization={org} />
                </td>
                <td className="py-2 pr-4">{org._count.memberships}</td>
                <td className="py-2 pr-4 text-muted-foreground">{org.contactEmail ?? '—'}</td>
                <td className="space-x-2 py-2 text-right whitespace-nowrap">
                  <Button variant="outline" size="sm" onClick={() => setPlanTarget(org)}>
                    Change plan
                  </Button>
                  {org.status === 'ACTIVE' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={updateStatus.isPending}
                      onClick={() => setSuspendTarget(org)}
                    >
                      Suspend
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={updateStatus.isPending}
                      onClick={() => activate(org.id)}
                    >
                      Activate
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ChangePlanDialog organization={planTarget} onClose={() => setPlanTarget(null)} />

      <ConfirmDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.name ?? 'this organization'}?`}
        description="Every member loses access to this organization's conferences, registrations, and data immediately. You can reactivate it at any time."
        confirmLabel="Suspend organization"
        onConfirm={confirmSuspend}
        isConfirming={updateStatus.isPending}
      />
    </>
  );
}

export default function AllOrganizationsPage() {
  const router = useRouter();
  const { data: currentUser, isLoading: isCurrentUserLoading } = useCurrentUser();
  const organizationsQuery = useAllOrganizations();

  // This page is platform-admin only — redirect anyone who isn't a Super Admin.
  useEffect(() => {
    if (!isCurrentUserLoading && currentUser && !currentUser.isSuperAdmin) {
      router.replace('/');
    }
  }, [currentUser, isCurrentUserLoading, router]);

  if (isCurrentUserLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Checking access…" />
      </div>
    );
  }

  // Redirect is underway — render nothing so the table doesn't flash during navigation.
  if (!currentUser?.isSuperAdmin) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">All organizations</h1>
          <p className="text-sm text-muted-foreground">
            Every organization on the platform. Suspending one blocks all of its members immediately.
          </p>
        </div>
        <Button render={<Link href="/organizations/new" />}>
          <Building2 className="size-4" /> Create an organization
        </Button>
      </div>

      <AsyncBoundary
        query={organizationsQuery}
        empty={<p className="text-sm text-muted-foreground">No organizations have been created yet.</p>}
      >
        {(organizations) => <OrganizationsTable organizations={organizations} />}
      </AsyncBoundary>
    </div>
  );
}
