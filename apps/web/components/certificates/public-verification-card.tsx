import { EventArt } from '@/components/events/event-art';
import {
  CERTIFICATE_TYPE_LABELS,
  type CertificateStatus,
  type CertificateVerification,
} from '@/lib/certificates/types';
import { HUES, type Hue } from '@/lib/events/brand';
import { formatDate } from '@/lib/format/date';

const NOT_ISSUED = { title: 'This certificate is not issued yet', hue: 'sun' } as const;
const RESULTS: Record<CertificateStatus, { title: string; hue: Hue }> = {
  ISSUED: { title: 'This certificate is valid', hue: 'mint' },
  REVOKED: { title: 'This certificate was revoked', hue: 'coral' },
  ELIGIBLE: NOT_ISSUED,
  GENERATED: NOT_ISSUED,
};

/**
 * Renders ONLY the 6 fields the backend's public verification response
 * actually carries — never add a link back to any authenticated
 * resource here; the entire point of this minimum-field response is
 * that anonymous verification never becomes a pivot into the real
 * registration/user record.
 */
export function PublicVerificationCard({ verification }: { verification: CertificateVerification }) {
  const { title, hue } = RESULTS[verification.status];
  const { solid, onSolid } = HUES[hue];
  const details = [
    ['Holder', verification.holderName],
    ['Conference', verification.conferenceName],
    ['Type', CERTIFICATE_TYPE_LABELS[verification.certificateType]],
    ['Issued', verification.issuedAt ? formatDate(verification.issuedAt) : 'Not yet'],
    ['Number', verification.certificateNumber],
  ];
  return (
    <div className="w-full max-w-2xl drop-shadow-[0_1rem_2rem_rgb(20_22_58/0.14)]">
      <div className="ticket-body overflow-hidden rounded-t-3xl" style={{ backgroundColor: solid, color: onSolid }}>
        <div className="h-32 sm:h-40">
          <EventArt seed={verification.certificateNumber} color={solid} columns={8} rows={2} />
        </div>
        <h1 className="display p-7 text-5xl sm:p-10 sm:text-6xl">{title}</h1>
      </div>
      <dl className="ticket-stub grid gap-x-8 gap-y-6 rounded-b-3xl bg-card p-7 sm:grid-cols-2 sm:p-10">
        {details.map(([term, value]) => (
          <div key={term} className="first:sm:col-span-2">
            <dt className="text-muted-foreground">{term}</dt>
            <dd className={term === 'Holder' ? 'display text-4xl' : 'text-lg font-semibold wrap-anywhere'}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
