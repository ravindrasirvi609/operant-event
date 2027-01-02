import { Badge } from '@/components/ui/badge';
import { SPONSOR_PAYMENT_STATUS_LABELS, type SponsorPaymentStatus } from '@/lib/sponsors/types';

const VARIANTS: Record<SponsorPaymentStatus, 'outline' | 'secondary' | 'default'> = {
  PENDING: 'outline',
  INVOICED: 'secondary',
  PAID: 'default',
};

/** Shared by sponsors and exhibitors — both have the identical PENDING/INVOICED/PAID lifecycle. */
export function PaymentStatusBadge({ status }: { status: SponsorPaymentStatus }) {
  return <Badge variant={VARIANTS[status]}>{SPONSOR_PAYMENT_STATUS_LABELS[status]}</Badge>;
}
