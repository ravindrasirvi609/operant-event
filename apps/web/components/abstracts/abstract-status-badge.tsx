import { StatusBadge } from '@/components/ui/status-badge';
import { ABSTRACT_STATUS_LABELS, ABSTRACT_STATUS_TONES } from '@/lib/abstracts/labels';
import type { AbstractStatus } from '@/lib/abstracts/types';

export function AbstractStatusBadge({ status }: { status: AbstractStatus }) {
  return <StatusBadge tone={ABSTRACT_STATUS_TONES[status]}>{ABSTRACT_STATUS_LABELS[status]}</StatusBadge>;
}
