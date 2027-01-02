import type { Metadata } from 'next';
import { AbstractDetail } from '@/components/abstracts/abstract-detail';

export const metadata: Metadata = { title: 'Abstract' };

export default async function OrganizerAbstractDetailPage({ params }: { params: Promise<{ conferenceId: string; abstractId: string }> }) {
  const { conferenceId, abstractId } = await params;
  return <AbstractDetail conferenceId={conferenceId} abstractId={abstractId} />;
}
