import Link from 'next/link';
import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react';

import { ConferenceStatusBadge } from '@/components/conferences/conference-status-badge';
import type { Conference } from '@/lib/conferences/types';
import { formatEventDates } from '@/lib/events/brand';

const DAY = 86_400_000;

/** Compares whole days: today where the event is, and the saved first and last day. */
function timingLabel({ startDate, endDate, timezone }: Conference) {
  // Swedish writes dates the ISO way: "2027-03-04".
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: timezone });
  if (today > endDate.slice(0, 10)) {
    return 'Ended';
  }
  const days = (Date.parse(startDate.slice(0, 10)) - Date.parse(today)) / DAY;
  if (days <= 0) {
    return 'Happening now';
  }
  return days === 1 ? 'Starts tomorrow' : `Starts in ${days} days`;
}

interface ConferenceCardProps {
  conference: Conference;
}

export function ConferenceCard({
  conference,
}: ConferenceCardProps) {
  const location = [
    conference.venueName,
    conference.city,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Link
      href={`/conferences/${conference.id}`}
      className="group relative flex flex-col gap-3 rounded-xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ArrowUpRight className="absolute right-4 top-4 size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />

      <div className="flex items-center gap-2">
        <ConferenceStatusBadge
          status={conference.status}
        />

        <span className="text-xs text-muted-foreground">
          {timingLabel(conference)}
        </span>
      </div>

      <div className="pr-6">
        <h3 className="line-clamp-1 text-base font-semibold">
          {conference.name}
        </h3>

        {conference.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {conference.description}
          </p>
        ) : null}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-4 border-t pt-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="size-3.5" />

          {formatEventDates(conference)}
        </span>

        {location ? (
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" />

            <span className="line-clamp-1">
              {location}
            </span>
          </span>
        ) : null}
      </div>
    </Link>
  );
}
