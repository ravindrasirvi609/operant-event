import type { Metadata } from 'next';
import { MembersInvitePanel } from '@/components/organizations/members-invite-panel';
import { MembersList } from '@/components/organizations/members-list';

export const metadata: Metadata = { title: 'Members' };

export default async function OrganizationMembersPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Members</h1>
      <MembersList organizationId={orgId} />
      <MembersInvitePanel organizationId={orgId} />
    </div>
  );
}
