import { StatusBadge } from '@/components/ui/status-badge';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from '@/lib/registrations/payments';
import type { OrderStatus } from '@/lib/registrations/types';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <StatusBadge tone={ORDER_STATUS_TONES[status]}>{ORDER_STATUS_LABELS[status]}</StatusBadge>;
}
