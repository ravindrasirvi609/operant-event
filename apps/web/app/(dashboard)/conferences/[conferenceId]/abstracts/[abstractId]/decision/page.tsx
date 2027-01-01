import type { Metadata } from 'next';
import { AbstractDecision } from '@/components/abstracts/abstract-decision';

export const metadata: Metadata = { title: 'Record decision' };

export default async function AbstractDecisionPage({ params }: { params: Promise<{ conferenceId: string; abstractId: string }> }) {
  const { conferenceId, abstractId } = await params;
  return <AbstractDecision conferenceId={conferenceId} abstractId={abstractId} />;
}
