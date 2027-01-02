import { CertificateStatusBadge } from '@/components/certificates/certificate-status-badge';
import { FileDownloadLink } from '@/components/files/file-download-link';
import { CERTIFICATE_TYPE_LABELS, type Certificate } from '@/lib/certificates/types';
import { formatDate } from '@/lib/format/date';

export function CertificateView({ certificate }: { certificate: Certificate }) {
  return (
    <div className="max-w-sm space-y-3 rounded-lg border p-4 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{certificate.certificateNumber}</h3>
        <CertificateStatusBadge status={certificate.status} />
      </div>
      <dl className="grid grid-cols-2 gap-1">
        <dt className="text-muted-foreground">Type</dt>
        <dd>{CERTIFICATE_TYPE_LABELS[certificate.certificateType]}</dd>
        <dt className="text-muted-foreground">Issued</dt>
        <dd>{certificate.issuedAt ? formatDate(certificate.issuedAt) : 'Not yet issued'}</dd>
      </dl>
      {certificate.status === 'ISSUED' && certificate.fileId ? (
  <FileDownloadLink
    certificateId={certificate.id}
    label="Download certificate PDF"
  />
) : certificate.status === 'REVOKED' ? (
  <p className="text-xs text-destructive">
    This certificate has been revoked.
  </p>
) : (
  <p className="text-xs text-muted-foreground">
    Certificate is not available for download yet.
  </p>
)}
    </div>
  );
}
