import type { Metadata } from 'next';
import { ImportRequestForm } from '@/components/jobs/import-request-form';

export const metadata: Metadata = { title: 'Imports' };

export default async function ImportsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <ImportRequestForm conferenceId={conferenceId} />;
}
