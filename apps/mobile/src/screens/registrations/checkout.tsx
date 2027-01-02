import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/errors';
import { pickPdf, pickPhoto } from '@/api/files';
import {
  useRefreshRegistration,
  useRegistrationOrder,
  useReportPayment,
  useStartPayment,
  useTicket,
} from '@/api/registrations';
import type { RegistrationOrder } from '@/api/types';
import { Button } from '@/components/button';
import { TextField } from '@/components/field';
import { FileField } from '@/components/file-field';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Section } from '@/components/section';
import { optional } from '@/lib/form';
import { formatMoney } from '@/lib/format';
import { paymentPages } from '@/lib/payment-pages';
import { spacing } from '@/theme';

export function CheckoutScreen({ registrationId }: { registrationId: string }) {
  const router = useRouter();
  const { registration, detail } = useTicket(registrationId);
  const query = useRegistrationOrder(registrationId);
  const start = useStartPayment(registrationId);
  const refresh = useRefreshRegistration(registrationId);
  // The API gives the address of the payment page only once, so it is kept to carry on later.
  const page = useQuery({
    queryKey: ['payment-page', registrationId],
    queryFn: () => paymentPages.find(registrationId),
  });
  const details = registration ?? detail.data;
  const status = detail.data?.status ?? registration?.status;
  const isPaid = status === 'CONFIRMED' || status === 'CHECKED_IN';

  async function pay(address: string) {
    await openBrowserAsync(address).catch(() => undefined);
    await refresh();
  }

  async function begin() {
    const created = await start.mutateAsync().catch(() => null);
    if (created?.checkoutUrl) {
      await paymentPages.save(registrationId, created.checkoutUrl);
      void page.refetch();
      await pay(created.checkoutUrl);
    }
  }

  return (
    <QueryScreen query={query} refresh={refresh}>
      {(existing) => (
        <>
          {details ? (
            <Section>
              {registration ? <Detail label="Event">{registration.conference.name}</Detail> : null}
              {registration ? (
                <Detail label="Attending as">{registration.registrationType.category.name}</Detail>
              ) : null}
              <Detail label="Registration number">{details.registrationNumber}</Detail>
              <Detail label={isPaid ? 'Paid' : 'To pay'}>
                {formatMoney(details.totalAmount, details.currency)}
              </Detail>
            </Section>
          ) : null}

          {start.isError ? <Notice tone="danger">{errorMessage(start.error)}</Notice> : null}

          {isPaid ? (
            <Notice
              tone="success"
              action={
                <Button
                  title="Open your ticket"
                  onPress={() =>
                    router.replace({
                      pathname: '/registrations/[registrationId]',
                      params: { registrationId },
                    })
                  }
                />
              }
            >
              Payment confirmed. Your registration is complete.
            </Notice>
          ) : !existing ? (
            <Button title="Continue to payment" loading={start.isPending} onPress={() => void begin()} />
          ) : existing.order.status !== 'PENDING' ? (
            <Notice tone="warning">
              This order can no longer be paid. Contact the organizer to register again.
            </Notice>
          ) : existing.paymentMode === 'MANUAL' ? (
            <ManualPayment registrationId={registrationId} existing={existing} />
          ) : (
            <View style={{ gap: spacing.md }}>
              <Notice>
                {page.data
                  ? 'Already paid? Confirmation can take a few minutes. Check again before paying a second time.'
                  : 'A payment was started for this order. If you have paid, confirmation can take a few minutes. Check again before paying a second time.'}
              </Notice>
              <Button title="Check again" variant="secondary" onPress={() => void refresh()} />
              {page.data ? (
                <Button title="Continue to the payment page" onPress={() => void pay(page.data as string)} />
              ) : null}
              {/* A payment page stops working after a while, and a payment can fail. */}
              <Button
                title={page.data ? 'Start the payment again' : 'Pay now'}
                variant={page.data ? 'secondary' : undefined}
                loading={start.isPending}
                onPress={() => void begin()}
              />
            </View>
          )}
        </>
      )}
    </QueryScreen>
  );
}

/** Paid by transfer, UPI or cash: the person says so, and the organizer confirms it. */
function ManualPayment({
  registrationId,
  existing,
}: {
  registrationId: string;
  existing: RegistrationOrder;
}) {
  const reported = existing.order.payments.find(({ status }) => status === 'PENDING');
  const rejected = reported
    ? undefined
    : existing.order.payments.findLast(({ status }) => status === 'FAILED');
  const report = useReportPayment(registrationId);
  const [editing, setEditing] = useState(false);
  const [reference, setReference] = useState(reported?.reference ?? '');
  const [proofFileId, setProofFileId] = useState(reported?.proofFileId ?? undefined);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  function send() {
    const body = { reference: optional(reference), proofFileId };
    if (!body.reference && !body.proofFileId) {
      setError('Add the reference number or a receipt.');
      return;
    }
    setError(undefined);
    report.mutate({ orderId: existing.order.id, ...body }, { onSuccess: () => setEditing(false) });
  }

  return (
    <>
      <Section title="How to pay">
        <Detail label="Order number">{existing.order.orderNumber}</Detail>
        <Detail label="Instructions">
          {existing.manualPaymentInstructions || 'Contact the organizer to find out how to pay.'}
        </Detail>
      </Section>
      {reported && !editing ? (
        <Notice
          tone="success"
          action={
            <Button title="Change what you sent" variant="secondary" onPress={() => setEditing(true)} />
          }
        >
          Sent. The organizer checks your payment, and your ticket is ready once they confirm it.
        </Notice>
      ) : (
        <View style={{ gap: spacing.lg }}>
          {rejected ? (
            <Notice tone="warning">
              {`The organizer could not confirm your last payment${rejected.rejectionReason ? `: ${rejected.rejectionReason}` : '.'}
Check the details and send them again.`}
            </Notice>
          ) : null}
          {report.isError ? <Notice tone="danger">{errorMessage(report.error)}</Notice> : null}
          <TextField
            label="Payment reference"
            hint="The transaction number from your bank or UPI app."
            value={reference}
            onChangeText={setReference}
            error={error}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <FileField
            label="Receipt (optional)"
            hint="A photo or a PDF, up to 5 MB."
            uploaded={proofFileId !== undefined}
            onChange={setProofFileId}
            onBusy={setUploading}
            pickers={[
              { title: 'Photo', pick: pickPhoto },
              { title: 'PDF', pick: pickPdf },
            ]}
          />
          <Button title="I have paid" loading={report.isPending} disabled={uploading} onPress={send} />
        </View>
      )}
    </>
  );
}
