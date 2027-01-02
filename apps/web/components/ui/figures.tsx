import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A row of headline numbers sharing one frame. */
export function Figures({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <dl className={cn('grid gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border', className)}>{children}</dl>
  );
}

export function Figure({ label, value, isUrgent = false }: { label: string; value: number | string; isUrgent?: boolean }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1 bg-card p-4 md:p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn('text-2xl font-semibold tracking-tight tabular-nums', isUrgent && 'text-destructive')}>
        {value.toLocaleString('en-IN')}
      </dd>
    </div>
  );
}
