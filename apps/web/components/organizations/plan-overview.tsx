'use client';

import Link from 'next/link';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { StatusBadge } from '@/components/ui/status-badge';
import { useOrganizationPlan } from '@/hooks/use-organization-plan';
import { formatDate } from '@/lib/format/date';
import { PLAN_NAMES, type PlanLimits } from '@/lib/organizations/plan';

const ROWS: { key: keyof PlanLimits; label: string }[] = [
  { key: 'activeEvents', label: 'Published events' },
  { key: 'registrationsPerEvent', label: 'Registrations at your largest event' },
  { key: 'members', label: 'Team members and invitations' },
];

export function PlanOverview({ organizationId }: { organizationId: string }) {
  return (
    <AsyncBoundary query={useOrganizationPlan(organizationId)}>
      {({ plan, planExpiresAt, isExpired, limits, usage }) => (
        <div className="max-w-xl space-y-5">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{PLAN_NAMES[plan]}</span>
            {isExpired ? <StatusBadge tone="warning">Ended</StatusBadge> : null}
            {planExpiresAt ? (
              <span className="text-sm text-muted-foreground">
                {isExpired ? 'until' : 'valid until'} {formatDate(planExpiresAt)}
              </span>
            ) : null}
          </p>
          {isExpired ? (
            <p className="text-sm">The limits of the Free plan apply. Everything you have stays as it is.</p>
          ) : null}
          <dl className="space-y-4">
            {ROWS.map(({ key, label }) => (
              <UsageRow key={key} label={label} used={usage[key]} limit={limits[key]} />
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">
            Need more?{' '}
            <Link href="/terms#contact" className="font-medium text-primary underline underline-offset-4">
              Contact us
            </Link>{' '}
            for a bigger plan.
          </p>
        </div>
      )}
    </AsyncBoundary>
  );
}

function UsageRow({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const isFull = limit !== null && used >= limit;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-4 text-sm">
        <dt>{label}</dt>
        <dd className="font-medium tabular-nums">
          {limit === null ? `${used.toLocaleString('en-GB')}, no limit` : `${used.toLocaleString('en-GB')} of ${limit.toLocaleString('en-GB')}`}
          {isFull ? <span className="text-warning"> (full)</span> : null}
        </dd>
      </div>
      {limit === null ? null : (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={isFull ? 'h-full rounded-full bg-warning' : 'h-full rounded-full bg-primary'}
            style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
