'use client';

import { toast } from 'sonner';
import { STATUS_LABELS } from '@/components/conferences/conference-status-badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useChangeConferenceStatus } from '@/hooks/use-conferences';
import { errorMessage } from '@/lib/api/error-message';
import { CONFERENCE_STATUSES, type ConferenceStatus } from '@/lib/conferences/types';

export function ConferenceStatusControl({ conferenceId, status }: { conferenceId: string; status: ConferenceStatus }) {
  const changeStatus = useChangeConferenceStatus(conferenceId);

  function handleChange(next: ConferenceStatus | null) {
    if (!next || next === status) {
      return;
    }
    changeStatus.mutate(next, {
      onSuccess: () => toast.success(`Status changed to ${STATUS_LABELS[next]}`),
      onError: (error) => toast.error(errorMessage(error, 'The status was not changed. Try again.')),
    });
  }

  return (
    <div className="max-w-2xl space-y-2">
      <label htmlFor="conference-status" className="text-sm font-medium">
        Status
      </label>
      <p className="text-sm text-muted-foreground">
        Moves the conference straight to another stage. The change takes effect immediately.
      </p>
      <Select value={status} onValueChange={handleChange} disabled={changeStatus.isPending}>
        <SelectTrigger id="conference-status" className="w-full sm:w-64">
          <SelectValue>{STATUS_LABELS[status]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {CONFERENCE_STATUSES.map((value) => (
            <SelectItem key={value} value={value}>
              {STATUS_LABELS[value]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
