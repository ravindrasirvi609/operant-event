import type { Metadata } from 'next';
import { AuditLogTable } from '@/components/audit/audit-log-table';

export const metadata: Metadata = { title: 'Audit log' };

export default async function AuditLogPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Audit log</h1>
      <AuditLogTable organizationId={orgId} />
    </div>
  );
}
