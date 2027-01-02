import type { Metadata } from 'next';
import { ImportRequestForm } from '@/components/jobs/import-request-form';

export const metadata: Metadata = { title: 'Imports' };

export default async function ImportsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Imports</h2>
      <ImportRequestForm conferenceId={conferenceId} />
    </div>
  );
}
