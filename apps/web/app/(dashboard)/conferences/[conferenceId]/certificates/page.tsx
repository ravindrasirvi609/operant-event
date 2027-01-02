import type { Metadata } from 'next';
import { CertificateGenerationPanel } from '@/components/certificates/certificate-generation-panel';

export const metadata: Metadata = { title: 'Certificates' };

export default async function CertificatesPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <CertificateGenerationPanel conferenceId={conferenceId} />;
}
