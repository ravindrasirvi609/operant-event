import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useMe } from '@/api/account';
import { useRegistrationOrder, useTicket } from '@/api/registrations';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { EventTicket } from '@/components/event-ticket';
import { Notice } from '@/components/notice';
import { QrCode } from '@/components/qr-code';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { formatMoney } from '@/lib/format';
import { spacing } from '@/theme';

export function TicketScreen({ registrationId }: { registrationId: string }) {
  const router = useRouter();
  const { list, detail, registration } = useTicket(registrationId);
  const me = useMe().data;
  const order = useRegistrationOrder(registrationId).data?.order;
  const qrCode = detail.data?.qrCode;

  return (
    <QueryScreen query={list} refresh={() => Promise.all([list.refetch(), detail.refetch()])}>
      {() => {
        if (!registration) {
          return (
            <EmptyState icon="ticket" title="This registration isn't yours">
              Sign in with the account you registered with.
            </EmptyState>
          );
        }
        const { conference, status } = registration;
        const conferenceId = conference.id;
        const isPaid = status === 'CONFIRMED' || status === 'CHECKED_IN';
        const openOrder = (orderId: string) =>
          router.push({ pathname: '/orders/[orderId]', params: { orderId } });
        return (
          <>
            <EventTicket
              registration={registration}
              stub={
                isPaid && qrCode ? (
                  <View style={{ alignItems: 'center', gap: spacing.md }}>
                    <QrCode
                      value={qrCode}
                      size={240}
                      label={`Ticket code for ${registration.registrationNumber}`}
                    />
                    {me ? <Text variant="title">{`${me.firstName} ${me.lastName}`}</Text> : null}
                    <Text variant="small" color="muted" style={{ textAlign: 'center' }}>
                      Show this at the door. It opens without a connection.
                    </Text>
                  </View>
                ) : isPaid ? (
                  <Notice tone="warning">
                    The code for the door has not loaded yet. Connect to the internet and pull down.
                  </Notice>
                ) : status === 'PENDING' ? (
                  <View style={{ gap: spacing.md }}>
                    <Text variant="small" color="muted">
                      {`${formatMoney(registration.totalAmount, registration.currency)} to pay. Your code for the door appears here after the payment is confirmed.`}
                    </Text>
                    <Button
                      title="Complete your payment"
                      onPress={() =>
                        router.push({
                          pathname: '/registrations/[registrationId]/checkout',
                          params: { registrationId },
                        })
                      }
                    />
                  </View>
                ) : (
                  <Text variant="small" color="muted">
                    This registration is no longer valid for the event.
                  </Text>
                )
              }
            />
            <Section>
              <Row
                icon="programme"
                title="Programme"
                onPress={() =>
                  router.push({
                    pathname: '/programme/[conferenceId]',
                    params: { conferenceId, timezone: conference.timezone },
                  })
                }
              />
              <Row
                icon="calendar"
                title="About the event"
                onPress={() =>
                  router.push({
                    pathname: '/events/[organizationSlug]/[eventSlug]',
                    params: { organizationSlug: conference.organization.slug, eventSlug: conference.slug },
                  })
                }
              />
              {order ? (
                <Row icon="payment" title="Payment and invoice" onPress={() => openOrder(order.id)} />
              ) : null}
              {status === 'CHECKED_IN' ? (
                <Row
                  icon="review"
                  title="Give feedback"
                  detail="Needed before you can download your certificate"
                  onPress={() =>
                    router.push({
                      pathname: '/conferences/[conferenceId]/feedback',
                      params: { conferenceId },
                    })
                  }
                />
              ) : null}
            </Section>
          </>
        );
      }}
    </QueryScreen>
  );
}
