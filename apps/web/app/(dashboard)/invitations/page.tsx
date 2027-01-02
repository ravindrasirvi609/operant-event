import type { Metadata } from 'next';
import { InvitationList } from '@/components/organizations/invitation-list';

export const metadata: Metadata = { title: 'Invitations' };

export default function InvitationsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Invitations</h1>
      <InvitationList />
    </div>
  );
}
