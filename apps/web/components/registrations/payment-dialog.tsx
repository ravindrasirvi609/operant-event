'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormField } from '@/components/ui/form-field';
import { Textarea } from '@/components/ui/textarea';
import { useApproveManualPayment, useRefundPayment, useRejectManualPayment } from '@/hooks/use-payments';
import { errorMessage } from '@/lib/api/error-message';
import { formatMoney } from '@/lib/format/money';
import { registrantName } from '@/lib/registrations/payments';
import type { Order } from '@/lib/registrations/types';

export type PaymentAction = 'mark-paid' | 'reject' | 'refund';

/**
 * Confirms the payment decisions that need a second look. The registrant is
 * notified of each one. A refund changes the records without moving any money.
 */
export function PaymentDialog({
  action,
  order,
  onClose,
}: {
  action: PaymentAction | null;
  /** Stays set while the dialog closes, so the text does not change as it fades. */
  order: Order | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const approve = useApproveManualPayment();
  const reject = useRejectManualPayment();
  const refund = useRefundPayment();
  const who = order && registrantName(order) ? ` from ${registrantName(order)}` : '';
  const total = order ? formatMoney(order.total, order.currency) : '';

  function close() {
    setReason('');
    onClose();
  }

  const outcome = (done: string, failed: string) => ({
    onSuccess: () => {
      toast.success(done);
      close();
    },
    onError: (error: Error) => toast.error(errorMessage(error, failed)),
  });

  function openFor(wanted: PaymentAction) {
    return { open: action === wanted, onOpenChange: (open: boolean) => (open ? undefined : close()) };
  }

  return (
    <>
      <ConfirmDialog
        {...openFor('mark-paid')}
        title={`Mark ${order?.orderNumber} as paid?`}
        description={`The registrant hasn't reported a payment. Continue only if you have received ${total}. Their registration is confirmed and they are notified.`}
        confirmLabel="Mark as paid"
        confirmVariant="default"
        isConfirming={approve.isPending}
        onConfirm={() =>
          order &&
          approve.mutate(order.id, outcome(`${order.orderNumber} marked as paid`, 'The order was not changed. Try again.'))
        }
      />
      <ConfirmDialog
        {...openFor('reject')}
        title={`Reject the payment${who}?`}
        description="The order stays unpaid. The registrant is notified with your reason and can send their payment details again."
        confirmLabel="Reject payment"
        isConfirming={reject.isPending}
        onConfirm={() =>
          order &&
          reject.mutate(
            { orderId: order.id, reason: reason.trim() || undefined },
            outcome(`Payment rejected for ${order.orderNumber}`, 'The payment was not rejected. Try again.'),
          )
        }
      >
        <FormField label="Reason for the registrant (optional)" htmlFor="reject-reason">
          <Textarea id="reject-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
      </ConfirmDialog>
      {/* SRS §35: refunds require typing the word. */}
      <ConfirmDialog
        {...openFor('refund')}
        title={`Refund ${order?.orderNumber}?`}
        description={`This cancels the registration, notifies the registrant and can't be undone here. It doesn't send any money: return the ${total} yourself.`}
        confirmLabel="Mark as refunded"
        requireTypedConfirmation="REFUND"
        isConfirming={refund.isPending}
        onConfirm={() =>
          order &&
          refund.mutate(
            order.id,
            outcome(`${order.orderNumber} marked as refunded`, 'The order was not refunded. Try again.'),
          )
        }
      />
    </>
  );
}
