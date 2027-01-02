import { Stack, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useMyAbstracts, useMyAssignments } from '@/api/abstracts';
import { useInvitations, useMe, useNotifications } from '@/api/account';
import { useMyEvents } from '@/api/my-events';
import { useMyRegistrations } from '@/api/registrations';
import type { MyRegistration } from '@/api/types';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { EventTicket } from '@/components/event-ticket';
import { Icon } from '@/components/icon';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { Tiles } from '@/components/tiles';
import { countOf, formatDateOnly, formatEventDates } from '@/lib/format';
import { REGISTRATION_STATUS } from '@/lib/labels';
import { rolesAt, saysMoreThanTicket } from '@/lib/my-roles';
import { arrangeRegistrations, isOver } from '@/lib/next-event';
import { radius, spacing, useTheme } from '@/theme';

export function HomeScreen() {
  const router = useRouter();
  const me = useMe();
  const registrations = useMyRegistrations();
  const events = useMyEvents();
  const abstracts = useMyAbstracts();
  const assignments = useMyAssignments(me.data?.isReviewer === true);
  const invitations = useInvitations();

  const revisions = abstracts.data?.filter(({ status }) => status === 'REVISION_REQUIRED') ?? [];
  const reviews = assignments.data?.filter(({ review, status }) => !review && isWaiting(status)) ?? [];

  const openTicket = ({ id }: MyRegistration) =>
    router.push({ pathname: '/registrations/[registrationId]', params: { registrationId: id } });

  const refresh = () =>
    Promise.all(
      [me, registrations, events, abstracts, invitations, ...(me.data?.isReviewer ? [assignments] : [])].map(
        (query) => query.refetch(),
      ),
    );

  const registrationRow = (registration: MyRegistration) => (
    <Row
      key={registration.id}
      title={registration.conference.name}
      detail={formatEventDates(registration.conference)}
      below={<Badge {...REGISTRATION_STATUS[registration.status]} />}
      onPress={() => openTicket(registration)}
    />
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: me.data ? `Hi ${me.data.firstName}` : 'Home',
          headerRight: () => <NotificationsButton />,
        }}
      />
      <QueryScreen query={registrations} refresh={refresh}>
        {(all) => {
          const { next, upcoming, past } = arrangeRegistrations(all);
          const more = events.data?.filter(
            (event) => !isOver(event.conference) && saysMoreThanTicket(event, next?.id),
          );
          const unpaid = (next ? [next, ...upcoming] : upcoming).filter(({ status }) => status === 'PENDING');
          return (
            <>
              {next ? (
                <EventTicket
                  registration={next}
                  onPress={() => openTicket(next)}
                  stub={
                    next.status === 'PENDING' ? null : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <Icon name="ticket" color="link" />
                        <Text color="link" style={{ fontWeight: '600' }}>
                          Show the code for the door
                        </Text>
                      </View>
                    )
                  }
                />
              ) : more?.length ? null : (
                <EmptyState
                  icon="ticket"
                  title="No event coming up"
                  action={<Button title="Find an event" onPress={() => router.navigate('/discover')} />}
                >
                  When you register for an event, your ticket is here.
                </EmptyState>
              )}

              <Tiles
                items={[
                  ...(next
                    ? [
                        {
                          icon: 'programme' as const,
                          title: 'Programme',
                          onPress: () =>
                            router.push({
                              pathname: '/programme/[conferenceId]',
                              params: { conferenceId: next.conference.id },
                            }),
                        },
                        {
                          icon: 'search' as const,
                          title: 'Find events',
                          onPress: () => router.navigate('/discover'),
                        },
                      ]
                    : []),
                  {
                    icon: 'certificate',
                    title: 'Certificates',
                    onPress: () => router.push('/certificates'),
                  },
                  { icon: 'work', title: 'Abstracts', onPress: () => router.navigate('/work') },
                ]}
              />

              <Section title="Waiting for you">
                {invitations.data?.length ? (
                  <Row
                    icon="organize"
                    title={countOf(invitations.data.length, 'invitation')}
                    detail={invitations.data.map(({ organization }) => organization.name).join(', ')}
                    onPress={() => router.push('/invitations')}
                  />
                ) : null}
                {unpaid.map((registration) => (
                  <Row
                    key={registration.id}
                    icon="payment"
                    title="Complete your payment"
                    detail={registration.conference.name}
                    onPress={() =>
                      router.push({
                        pathname: '/registrations/[registrationId]/checkout',
                        params: { registrationId: registration.id },
                      })
                    }
                  />
                ))}
                {revisions.map(({ id, title }) => (
                  <Row
                    key={id}
                    icon="work"
                    title="Revise your abstract"
                    detail={title}
                    onPress={() =>
                      router.push({ pathname: '/my-abstracts/[abstractId]', params: { abstractId: id } })
                    }
                  />
                ))}
                {reviews.map(({ id, abstract, dueDate }) => (
                  <Row
                    key={id}
                    icon="review"
                    title={dueDate ? `Review by ${formatDateOnly(dueDate)}` : 'Review an abstract'}
                    detail={abstract.title}
                    onPress={() =>
                      router.push({ pathname: '/my-reviews/[assignmentId]', params: { assignmentId: id } })
                    }
                  />
                ))}
              </Section>

              <Section title="Your events">
                {/* Without an answer about the other roles, the tickets are still known. */}
                {more?.map((event) => (
                  <Row
                    key={event.conference.id}
                    icon="calendar"
                    title={event.conference.name}
                    detail={`${formatEventDates(event.conference)}\n${rolesAt(event).join(', ')}`}
                    onPress={() =>
                      router.push({
                        pathname: '/my-events/[conferenceId]',
                        params: { conferenceId: event.conference.id },
                      })
                    }
                  />
                )) ?? upcoming.map(registrationRow)}
              </Section>
              <Section title="Earlier">{past.map(registrationRow)}</Section>
            </>
          );
        }}
      </QueryScreen>
    </>
  );
}

const isWaiting = (status: string) =>
  status === 'PENDING' || status === 'IN_PROGRESS' || status === 'OVERDUE';

function NotificationsButton() {
  const router = useRouter();
  const theme = useTheme();
  const unread = useNotifications().data?.filter(({ readAt }) => !readAt).length ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={10}
      onPress={() => router.push('/notifications')}
      style={{ padding: 6 }}
    >
      <Icon name="bell" color="text" size={24} />
      {unread ? (
        <View
          style={{
            position: 'absolute',
            top: 5,
            right: 5,
            width: 10,
            height: 10,
            borderRadius: radius.full,
            borderWidth: 2,
            borderColor: theme.canvas,
            backgroundColor: theme.danger,
          }}
        />
      ) : null}
    </Pressable>
  );
}
