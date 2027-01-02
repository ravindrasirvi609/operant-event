'use client';

import { useRef } from 'react';
import { OrderStatusBadge } from '@/components/registrations/order-status-badge';
import { InvoiceView } from '@/components/registrations/invoice-view';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { ButtonLink } from '@/components/ui/button-link';
import { useOrder, useRegistrationOrder } from '@/hooks/use-orders';
import { useInvoice } from '@/hooks/use-invoices';
import { pendingClaim } from '@/lib/registrations/payments';
import type { Order } from '@/lib/registrations/types';
import { formatMoney } from '@/lib/format/money';

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 10;

/** Polls `GET orders/:orderId` directly — gateway confirmation is webhook-driven and can lag the checkout redirect by a few seconds. */
export function OrderStatusView({ orderId }: { orderId: string }) {
  const pollCount = useRef(0);
  const orderQuery = useOrder(orderId, {
    refetchInterval: (query) => {
      if (query.state.data?.status !== 'PENDING' || pollCount.current >= MAX_POLLS) {
        return false;
      }
      pollCount.current += 1;
      return POLL_INTERVAL_MS;
    },
  });
  const invoiceQuery = useInvoice(orderId);

  return (
    <AsyncBoundary query={orderQuery}>
      {(order) => (
        <div className="max-w-lg space-y-4">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold">Order {order.orderNumber}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          {order.status === 'PENDING' ? <UnpaidOrder order={order} /> : null}
          <p className="text-sm">
            Total: {formatMoney(order.total, order.currency)}
          </p>
{invoiceQuery.isPending ? (
  <p className="text-sm text-muted-foreground">
    Checking invoice availability…
  </p>
) : invoiceQuery.isError ? (
  <div className="rounded-lg border p-3 text-sm">
    <p className="text-muted-foreground">
      Invoice is not available right now. Your order status is shown above.
    </p>
    <button
      type="button"
      className="mt-2 underline"
      onClick={() => invoiceQuery.refetch()}
    >
      Retry invoice
    </button>
  </div>
) : (
  <InvoiceView invoice={invoiceQuery.data ?? null} />
)}        </div>
      )}
    </AsyncBoundary>
  );
}

/** What an order that is not paid yet is waiting for, and the way to pay it. */
function UnpaidOrder({ order }: { order: Order }) {
  const { data, isPending } = useRegistrationOrder(order.registrationId);
  if (isPending) {
    return null;
  }
  const isSent = data && pendingClaim(data.order);
  return (
    <div className="space-y-3 rounded-lg border p-4 text-sm">
      <p>
        {isSent
          ? 'Your payment details are sent. The organizer checks your payment, and your registration is confirmed after that.'
          : data?.paymentMode === 'GATEWAY'
            ? 'This order is not paid yet. If you have just paid, confirmation can take a few minutes.'
            : 'This order is not paid yet.'}
      </p>
      <ButtonLink variant={isSent ? 'outline' : 'default'} href={`/registrations/${order.registrationId}/checkout`}>
        {isSent ? 'View payment details' : 'Go to payment'}
      </ButtonLink>
    </div>
  );
}
