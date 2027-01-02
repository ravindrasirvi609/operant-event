'use client';

import Link from 'next/link';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { registrationTypeName } from '@/components/registrations/registrant-table';
import { RegistrationStatusBadge } from '@/components/registrations/registration-status-badge';
import { useMyRegistrations } from '@/hooks/use-registrations';
import { formatEventDay } from '@/lib/program/event-time';

export function MyRegistrations() {
  return (
    <AsyncBoundary
      query={useMyRegistrations()}
      empty={<p className="text-sm text-muted-foreground">You have not registered for any event yet.</p>}
    >
      {(registrations) => (
        <ul className="max-w-2xl divide-y rounded-lg border">
          {registrations.map((registration) => (
            <li key={registration.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <Link href={`/registrations/${registration.id}`} className="font-medium hover:underline">
                  {registration.conference.name}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {/* The day is saved as midnight UTC, wherever the event is. */}
                  {formatEventDay(registration.conference.startDate, 'UTC')} ·{' '}
                  {registrationTypeName(registration.registrationType)} · {registration.registrationNumber}
                </p>
              </div>
              <RegistrationStatusBadge status={registration.status} />
            </li>
          ))}
        </ul>
      )}
    </AsyncBoundary>
  );
}
