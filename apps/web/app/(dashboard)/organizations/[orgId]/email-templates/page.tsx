import type { Metadata } from 'next';
import { EmailTemplateList } from '@/components/notifications/email-template-list';

export const metadata: Metadata = { title: 'Email templates' };

export default async function EmailTemplatesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Email templates</h1>
      <EmailTemplateList organizationId={orgId} />
    </div>
  );
}
