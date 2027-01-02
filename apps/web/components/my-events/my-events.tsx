'use client';

import {
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Mic2,
  ScanLine,
  Ticket,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { RegistrationStatusBadge } from '@/components/registrations/registration-status-badge';
import { ButtonLink } from '@/components/ui/button-link';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useActiveOrganization } from '@/hooks/use-active-organization';
import { useMyEvents } from '@/hooks/use-my-events';
import { formatEventDates } from '@/lib/events/brand';
import type { MyEvent } from '@/lib/my-events/types';

const DAY = 86_400_000;

/** The end date is saved as the start of the last day. */
const isOver = ({ conference }: MyEvent) => new Date(conference.endDate).getTime() + DAY < Date.now();

const count = (amount: number, one: string) => `${amount} ${amount === 1 ? one : `${one}s`}`;

export function MyEvents() {
  return (
    <AsyncBoundary
      query={useMyEvents()}
      empty={
        <EmptyState
          icon={CalendarDays}
          title="No events yet"
          description="Events you register for, submit to, review for, speak at or help run appear here."
          action={<ButtonLink href="/">Find an event</ButtonLink>}
        />
      }
    >
      {(events) => {
        const past = events.filter(isOver).reverse();
        return (
          <div className="space-y-10">
            <EventList events={events.filter((event) => !isOver(event))} />
            {past.length > 0 ? (
              <section className="space-y-4">
                <h2 className="text-lg font-semibold">Past events</h2>
                <EventList events={past} />
              </section>
            ) : null}
          </div>
        );
      }}
    </AsyncBoundary>
  );
}

function EventList({ events }: { events: MyEvent[] }) {
  return events.length === 0 ? (
    <p className="text-muted-foreground">Nothing coming up.</p>
  ) : (
    <ul className="space-y-6">
      {events.map((event) => (
        <li key={event.conference.id}>
          <EventRoles event={event} />
        </li>
      ))}
    </ul>
  );
}

function EventRoles({ event: { conference, registrations, abstracts, reviews, talks, team } }: { event: MyEvent }) {
  const { setActiveOrganization } = useActiveOrganization();
  const place = [conference.venueName, conference.city, conference.country].filter(Boolean).join(', ');
  // Organizer pages show the active organization, which may be another one.
  const openTeam = team ? () => setActiveOrganization(team.organizationId) : undefined;

  return (
    <article aria-labelledby={`event-${conference.id}`} className="overflow-hidden rounded-xl border bg-card">
      <header className="space-y-1 border-b bg-muted/40 px-5 py-4">
        <h3 id={`event-${conference.id}`} className="text-lg font-semibold text-balance break-words">
          {conference.name}
        </h3>
        <p className="text-sm text-muted-foreground">
          {formatEventDates(conference)}
          {place ? `, ${place}` : ''}
        </p>
        <p className="text-sm text-muted-foreground">Organized by {conference.organization.name}</p>
      </header>
      <ul className="divide-y">
        {registrations.map(({ id, category, registrationNumber, status }) => (
          <Role
            key={id}
            href={`/registrations/${id}`}
            icon={Ticket}
            title="Your ticket"
            detail={`${category}, ${registrationNumber}`}
            badge={<RegistrationStatusBadge status={status} />}
          />
        ))}
        {reviews ? (
          <Role
            href="/my-reviews"
            icon={ClipboardCheck}
            title="You review abstracts"
            detail={reviews.total > 0 ? `${count(reviews.total, 'abstract')} assigned to you` : 'Nothing assigned yet'}
            badge={reviews.open > 0 ? <StatusBadge tone="warning">{reviews.open} to do</StatusBadge> : null}
          />
        ) : null}
        {abstracts ? (
          <Role
            href="/my-abstracts"
            icon={FileText}
            title="Your abstracts"
            detail={count(abstracts.total, 'abstract')}
            badge={
              abstracts.needRevision > 0 ? (
                <StatusBadge tone="warning">{abstracts.needRevision} to revise</StatusBadge>
              ) : null
            }
          />
        ) : null}
        {talks ? (
          <Role
            href={`/my-talks#${conference.id}`}
            icon={Mic2}
            title="You are a speaker"
            detail={talks.sessions > 0 ? count(talks.sessions, 'session') : 'Your sessions are not published yet'}
          />
        ) : null}
        {team?.canCheckIn ? (
          <Role
            href={`/checkin/${conference.id}`}
            icon={ScanLine}
            title="Check people in"
            detail="Scan tickets at the door"
            onOpen={openTeam}
          />
        ) : null}
        {team ? (
          <Role
            href={`/conferences/${conference.id}`}
            icon={LayoutDashboard}
            title="Organizer workspace"
            detail={team.roles.join(', ')}
            onOpen={openTeam}
          />
        ) : null}
      </ul>
    </article>
  );
}

interface RoleProps {
  href: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  badge?: ReactNode;
  onOpen?: () => void;
}

function Role({ href, icon: Icon, title, detail, badge, onOpen }: RoleProps) {
  return (
    <li>
      <Link
        href={href}
        onClick={onOpen}
        className="flex items-center gap-4 px-5 py-3.5 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm break-words text-muted-foreground">{detail}</span>
        </span>
        {badge}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}
