import type { Metadata } from 'next';
import { CertificateGenerationPanel } from '@/components/certificates/certificate-generation-panel';

export const metadata: Metadata = { title: 'Certificates' };

export default async function CertificatesPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Certificates</h2>
      <CertificateGenerationPanel conferenceId={conferenceId} />
    </div>
  );
}
