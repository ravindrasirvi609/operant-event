import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import type { ConferenceStatus } from '@/lib/conferences/types';

export const STATUS_LABELS: Record<ConferenceStatus, string> = {
  DRAFT: 'Draft',
  OPEN: 'Open for submissions',
  REVIEW: 'Under review',
  REGISTRATION: 'Registration open',
  ONGOING: 'Ongoing',
  COMPLETED: 'Completed',
  ARCHIVED: 'Archived',
};

const STATUS_TONES: Record<ConferenceStatus, StatusTone> = {
  DRAFT: 'warning',
  OPEN: 'info',
  REVIEW: 'info',
  REGISTRATION: 'info',
  ONGOING: 'success',
  COMPLETED: 'neutral',
  ARCHIVED: 'neutral',
};

export function ConferenceStatusBadge({ status }: { status: ConferenceStatus }) {
  return <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>;
}
