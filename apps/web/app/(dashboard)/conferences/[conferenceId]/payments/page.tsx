import type { Metadata } from 'next';
import { PaymentsTable } from '@/components/registrations/payments-table';

export const metadata: Metadata = { title: 'Payments' };

export default async function PaymentsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <PaymentsTable conferenceId={conferenceId} />;
}
