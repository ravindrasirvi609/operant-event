import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { errorMessage } from '@/api/errors';
import { openFile } from '@/api/files';
import { useInvoice, useOrder } from '@/api/registrations';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Row, Section } from '@/components/section';
import { formatDate, formatMoney } from '@/lib/format';
import { ORDER_STATUS } from '@/lib/labels';

export function OrderScreen({ orderId }: { orderId: string }) {
  const router = useRouter();
  const query = useOrder(orderId);
  const invoice = useInvoice(orderId);
  const download = useMutation({
    mutationFn: (number: string) => openFile(`orders/${orderId}/invoice/download`, `Invoice ${number}`),
  });

  return (
    <QueryScreen query={query} refresh={() => Promise.all([query.refetch(), invoice.refetch()])}>
      {(order) => (
        <>
          <Section>
            <Detail label="Order number">{order.orderNumber}</Detail>
            <Detail label="Total">{formatMoney(order.total, order.currency)}</Detail>
            <Detail label="Status">
              <Badge {...ORDER_STATUS[order.status]} />
            </Detail>
          </Section>

          {order.status === 'PENDING' ? (
            <Button
              title="Go to payment"
              onPress={() =>
                router.push({
                  pathname: '/registrations/[registrationId]/checkout',
                  params: { registrationId: order.registrationId },
                })
              }
            />
          ) : null}

          {invoice.data ? (
            <Section title="Invoice">
              <Detail label="Invoice number">{invoice.data.invoiceNumber}</Detail>
              <Detail label="Issued">{formatDate(invoice.data.issuedAt)}</Detail>
              <Detail label="Amount">{formatMoney(invoice.data.total, order.currency)}</Detail>
            </Section>
          ) : null}
          {download.isError ? <Notice tone="danger">{errorMessage(download.error)}</Notice> : null}
          {invoice.data?.documentFileId ? (
            <Button
              title="Open invoice PDF"
              icon="file"
              variant="secondary"
              loading={download.isPending}
              onPress={() => download.mutate(invoice.data?.invoiceNumber ?? '')}
            />
          ) : null}

          <Section>
            <Row
              icon="ticket"
              title="Your registration"
              onPress={() =>
                router.push({
                  pathname: '/registrations/[registrationId]',
                  params: { registrationId: order.registrationId },
                })
              }
            />
          </Section>
        </>
      )}
    </QueryScreen>
  );
}
