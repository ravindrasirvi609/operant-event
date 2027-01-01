import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import type { RegistrationStatus } from '@/lib/registrations/types';

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING: 'Pending payment',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
  CHECKED_IN: 'Checked in',
};

const STATUS_TONES: Record<RegistrationStatus, StatusTone> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  CANCELLED: 'danger',
  REFUNDED: 'neutral',
  CHECKED_IN: 'success',
};

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  return <StatusBadge tone={STATUS_TONES[status]}>{REGISTRATION_STATUS_LABELS[status]}</StatusBadge>;
}
