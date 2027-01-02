'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { PaymentModeBranch } from '@/components/registrations/payment-mode-branch';
import { errorMessage } from '@/lib/api/error-message';
import {
  useCreateOrder,
  useRegistrationOrder,
} from '@/hooks/use-orders';
import { useRegistration } from '@/hooks/use-registrations';
import { pendingClaim, rejectedClaim } from '@/lib/registrations/payments';
import { hasTicket } from '@/lib/registrations/types';

export function CheckoutFlow({
  registrationId,
}: {
  registrationId: string;
}) {
  const registrationQuery = useRegistration(registrationId);
  const registration = registrationQuery.data;

  const existingOrderQuery = useRegistrationOrder(registrationId);
  const createOrder = useCreateOrder(registrationId);

  const registrationDetails = registration ? (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">
        Registration number
      </p>

      <p className="mt-1 font-semibold">
        {registration.registrationNumber}
      </p>

      <div className="mt-4 flex items-center justify-between gap-4 border-t pt-4">
        <span className="text-sm text-muted-foreground">
          Amount payable
        </span>

        <span className="text-lg font-semibold">
          {registration.currency === 'INR' ? '₹' : ''}
          {Number(registration.totalAmount).toLocaleString('en-IN')}{' '}
          {registration.currency}
        </span>
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        The payable amount is taken from your registration details.
      </p>
    </section>
  ) : registrationQuery.isPending ? (
    <div className="rounded-xl border p-4 text-sm text-muted-foreground">
      Loading registration details…
    </div>
  ) : registrationQuery.isError ? (
    <p role="alert" className="text-sm text-destructive">
      Could not load registration details. Please refresh the page or try again.
    </p>
  ) : null;

  if (registration && hasTicket(registration.status)) {
    return (
      <div className="space-y-4 rounded-xl border p-5">
        <h2 className="font-semibold">Registration confirmed</h2>

        <p className="text-sm text-muted-foreground">
          Your registration is complete. There is nothing left to pay.
        </p>

        <Link
          href={`/registrations/${registration.id}`}
          className="text-sm underline"
        >
          View registration and QR code
        </Link>
      </div>
    );
  }

  if (existingOrderQuery.isPending) {
    return (
      <div className="space-y-4">
        {registrationDetails}
        <p className="text-sm text-muted-foreground">
          Checking for an existing order…
        </p>
      </div>
    );
  }

  if (existingOrderQuery.isError) {
    return (
      <div className="space-y-4">
        {registrationDetails}
        <p role="alert" className="text-sm text-destructive">
          Could not check for an existing order. Refresh the page and try again.
        </p>
        <Button
          variant="outline"
          onClick={() => existingOrderQuery.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  const startPayment = (
    <>
      {createOrder.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(createOrder.error, 'The payment could not be started. Try again.')}
        </p>
      ) : null}

      <Button
        disabled={createOrder.isPending || !registration}
        onClick={() => createOrder.mutate(undefined)}
      >
        {createOrder.isPending
          ? 'Starting checkout…'
          : 'Continue to payment'}
      </Button>
    </>
  );

  const existing = existingOrderQuery.data;

  if (!existing) {
    return (
      <div className="space-y-4">
        {registrationDetails}
        {startPayment}
      </div>
    );
  }

  const { order, paymentMode, manualPaymentInstructions } = existing;
  const checkoutUrl = createOrder.data?.checkoutUrl;

  return (
    <div className="space-y-4">
      {registrationDetails}

      {order.status !== 'PENDING' ? (
        <p className="rounded-lg border p-3 text-sm text-muted-foreground">
          {order.status === 'PAID'
            ? 'This order is paid.'
            : 'This order can no longer be paid. Contact the organizer to register again.'}
        </p>
      ) : paymentMode === 'MANUAL' || checkoutUrl ? (
        <PaymentModeBranch
          orderResult={{ order, checkoutUrl, manualPaymentInstructions }}
          orderId={order.id}
          manualInstructionsText={manualPaymentInstructions}
          sent={pendingClaim(order)}
          rejected={rejectedClaim(order)}
        />
      ) : (
        <>
          <p className="rounded-lg border p-3 text-sm text-muted-foreground">
            A payment was started for this order. If you have paid, confirmation
            can take a few minutes. Check again before paying a second time.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={existingOrderQuery.isFetching}
              onClick={() => {
                void registrationQuery.refetch();
                void existingOrderQuery.refetch();
              }}
            >
              Check again
            </Button>
            {startPayment}
          </div>
        </>
      )}

      <Link
        href={`/orders/${order.id}`}
        className="text-sm text-muted-foreground underline"
      >
        View order status
      </Link>
    </div>
  );
}
