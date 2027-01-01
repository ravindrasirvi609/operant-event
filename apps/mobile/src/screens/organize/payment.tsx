import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/errors';
import { openFile } from '@/api/files';
import { useOrders, usePaymentAction, usePermissions } from '@/api/organizer';
import type { OrganizerOrder } from '@/api/types';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Section } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { optional } from '@/lib/form';
import { formatDateTime, formatMoney } from '@/lib/format';
import { ORDER_STATUS } from '@/lib/labels';
import { PERMISSIONS } from '@/lib/permissions';
import { useOrganization } from '@/session/organization-provider';
import { spacing } from '@/theme';
import { paymentToCheck } from './payments';

export function PaymentScreen({ conferenceId, orderId }: { conferenceId: string; orderId: string }) {
  const query = useOrders(conferenceId);
  return (
    <QueryScreen query={query}>
      {(orders) => {
        const order = orders.find(({ id }) => id === orderId);
        return order ? (
          <OrderDetails conferenceId={conferenceId} order={order} />
        ) : (
          <EmptyState icon="payment" title="This payment isn't here">
            It may belong to another event.
          </EmptyState>
        );
      }}
    </QueryScreen>
  );
}

function OrderDetails({ conferenceId, order }: { conferenceId: string; order: OrganizerOrder }) {
  const organizationId = useOrganization().active?.id;
  const { can } = usePermissions(conferenceId);
  const action = usePaymentAction(conferenceId, order.id);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const { user, registrationNumber } = order.registration;
  const name = `${user.firstName} ${user.lastName}`;
  const amount = formatMoney(order.total, order.currency);
  const waiting = paymentToCheck(order);
  const shown = waiting ?? order.payments.find(({ status }) => status === 'SUCCESS') ?? order.payments.at(-1);

  const proof = useMutation({
    mutationFn: (paymentId: string) =>
      openFile(`orders/${order.id}/payments/${paymentId}/proof`, `Receipt ${order.orderNumber}`, {
        organizationId,
      }),
  });

  async function approve() {
    const sure = await confirm({
      title: `Confirm ${amount} from ${name}?`,
      message: 'Their registration is confirmed, and they get their ticket and invoice.',
      action: 'Confirm payment',
    });
    if (sure) {
      action.mutate({ type: 'approve' });
    }
  }

  async function refund() {
    const sure = await confirm({
      title: `Mark ${amount} as refunded?`,
      message: `${name} loses their ticket. Return the money yourself: this only records it.`,
      action: 'Mark as refunded',
      destructive: true,
    });
    if (sure) {
      action.mutate({ type: 'refund' });
    }
  }

  return (
    <>
      <Section>
        <Detail label="Registrant">{name}</Detail>
        <Detail label="Registration number">{registrationNumber}</Detail>
        <Detail label="Order number">{order.orderNumber}</Detail>
        <Detail label="Amount">{amount}</Detail>
        <Detail label="Status">
          <Badge {...(waiting ? { label: 'To check', tone: 'warning' } : ORDER_STATUS[order.status])} />
        </Detail>
        {shown ? <Detail label="Reference they gave">{shown.reference ?? 'None'}</Detail> : null}
        {shown?.paidAt ? <Detail label="Paid">{formatDateTime(shown.paidAt)}</Detail> : null}
      </Section>

      {proof.isError ? <Notice tone="danger">{errorMessage(proof.error)}</Notice> : null}
      {action.isError ? <Notice tone="danger">{errorMessage(action.error)}</Notice> : null}

      {shown?.proofFileId && can(PERMISSIONS.PAYMENT_MANAGE) ? (
        <Button
          title="Open the receipt"
          icon="file"
          variant="secondary"
          loading={proof.isPending}
          onPress={() => proof.mutate(shown.id)}
        />
      ) : null}

      {order.status === 'PENDING' && can(PERMISSIONS.PAYMENT_MANAGE) ? (
        rejecting ? (
          <View style={{ gap: spacing.lg }}>
            <TextField
              label="Reason (optional)"
              hint="The registrant sees this and can send the details again."
              multiline
              value={reason}
              onChangeText={setReason}
            />
            <Button
              title="Reject payment"
              variant="danger"
              loading={action.isPending}
              onPress={() =>
                action.mutate(
                  { type: 'reject', reason: optional(reason) },
                  { onSuccess: () => setRejecting(false) },
                )
              }
            />
            <Button title="Cancel" variant="plain" onPress={() => setRejecting(false)} />
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            <Button title="Confirm payment" loading={action.isPending} onPress={() => void approve()} />
            {waiting ? (
              <Button
                title="Reject payment"
                variant="secondary"
                disabled={action.isPending}
                onPress={() => setRejecting(true)}
              />
            ) : null}
          </View>
        )
      ) : null}

      {order.status === 'PAID' && can(PERMISSIONS.PAYMENT_REFUND) ? (
        <Button
          title="Mark as refunded"
          variant="danger"
          loading={action.isPending}
          onPress={() => void refund()}
        />
      ) : null}
    </>
  );
}
