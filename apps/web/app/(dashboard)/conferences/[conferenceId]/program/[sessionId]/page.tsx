import type { Metadata } from 'next';
import { SessionDetail } from '@/components/program/session-detail';

export const metadata: Metadata = { title: 'Session' };

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ conferenceId: string; sessionId: string }>;
}) {
  const { conferenceId, sessionId } = await params;
  return <SessionDetail conferenceId={conferenceId} sessionId={sessionId} />;
}
