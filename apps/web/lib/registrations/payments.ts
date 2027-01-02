import type { StatusTone } from '@/components/ui/status-badge';
import type { Order, OrderStatus, Payment, PaymentStatus } from '@/lib/registrations/types';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
  PARTIALLY_REFUNDED: 'Partially refunded',
  REFUNDED: 'Refunded',
};

export const ORDER_STATUS_TONES: Record<OrderStatus, StatusTone> = {
  PENDING: 'warning',
  PAID: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
  PARTIALLY_REFUNDED: 'info',
  REFUNDED: 'neutral',
};

const MANUAL_LABELS: Record<PaymentStatus, string> = {
  INITIATED: 'Not reported yet',
  PENDING: 'Waiting for you to confirm',
  SUCCESS: 'Confirmed',
  FAILED: 'Rejected',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

const ONLINE_LABELS: Record<PaymentStatus, string> = {
  INITIATED: 'Online payment started',
  PENDING: 'Online payment in progress',
  SUCCESS: 'Paid online',
  FAILED: 'Online payment failed',
  CANCELLED: 'Online payment cancelled',
  REFUNDED: 'Online payment refunded',
};

export const isManual = (payment: Payment) => payment.provider === 'MANUAL';

export const paymentLabel = (payment: Payment) => (isManual(payment) ? MANUAL_LABELS : ONLINE_LABELS)[payment.status];

/** Whose order it is; blank when the API did not say. */
export const registrantName = ({ registration }: Order) =>
  registration ? `${registration.user.firstName} ${registration.user.lastName}` : '';

/** A payment the registrant says they made, which an organizer still has to confirm or reject. */
export const pendingClaim = (order: Order) =>
  order.payments?.find((payment) => isManual(payment) && payment.status === 'PENDING');

/** The last payment the organizer turned down, unless the registrant has reported one again since. */
export const rejectedClaim = (order: Order) =>
  pendingClaim(order)
    ? undefined
    : order.payments?.findLast((payment) => isManual(payment) && payment.status === 'FAILED');
