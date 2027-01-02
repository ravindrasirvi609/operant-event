import type { Metadata } from 'next';
import { ExportRequestForm } from '@/components/jobs/export-request-form';

export const metadata: Metadata = { title: 'Exports' };

export default async function ExportsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Exports</h2>
      <ExportRequestForm conferenceId={conferenceId} />
    </div>
  );
}
