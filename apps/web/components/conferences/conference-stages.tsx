import { STATUS_LABELS } from '@/components/conferences/conference-status-badge';
import { CONFERENCE_STATUSES, type ConferenceStatus } from '@/lib/conferences/types';
import { cn } from '@/lib/utils';

const STAGES = CONFERENCE_STATUSES.filter((status) => status !== 'ARCHIVED');

/** Where the conference is on its way from draft to completed. Phones show the line and name only the next stage. */
export function ConferenceStages({ status }: { status: ConferenceStatus }) {
  const current = status === 'ARCHIVED' ? STAGES.length : STAGES.indexOf(status);
  const next = STAGES[current + 1];

  return (
    <div>
      <ol aria-label="Conference stages" className="flex gap-1.5 md:gap-2">
        {STAGES.map((stage, index) => (
          <li
            key={stage}
            aria-current={index === current ? 'step' : undefined}
            className={cn(
              'flex-1 border-t-2 text-sm md:pt-3',
              index <= current ? 'border-primary' : 'border-border',
              index === current ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            <span className="max-md:sr-only">{STATUS_LABELS[stage]}</span>
            {index < current ? <span className="sr-only"> (done)</span> : null}
          </li>
        ))}
      </ol>
      {next ? <p className="mt-2 text-sm text-muted-foreground md:hidden">Next stage: {STATUS_LABELS[next]}</p> : null}
    </div>
  );
}
