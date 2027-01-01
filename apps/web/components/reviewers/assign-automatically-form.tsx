'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAutoAssignReviews } from '@/hooks/use-review-assignments';
import { errorMessage } from '@/lib/api/error-message';

const COUNTS = [1, 2, 3];
const reviewers = (count: number) => `${count} ${count === 1 ? 'reviewer' : 'reviewers'}`;

export function AssignAutomaticallyForm({ conferenceId }: { conferenceId: string }) {
  const [perAbstract, setPerAbstract] = useState(1);
  const [dueDate, setDueDate] = useState('');
  const autoAssign = useAutoAssignReviews(conferenceId);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    autoAssign.mutate(
      { reviewersPerAbstract: perAbstract, dueDate: dueDate || undefined },
      {
        onSuccess: ({ assigned, skipped }) => {
          const description = skipped
            ? `${skipped} ${skipped === 1 ? 'abstract' : 'abstracts'} skipped: enough reviewers already, or nobody free of conflicts.`
            : undefined;
          if (assigned === 0) {
            toast.info('No new reviews were assigned', { description });
          } else {
            toast.success(`${assigned} ${assigned === 1 ? 'review' : 'reviews'} assigned`, { description });
          }
        },
        onError: (error) => toast.error(errorMessage(error, 'Reviewers were not assigned. Try again.')),
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="max-w-prose text-muted-foreground">
        Spreads submitted abstracts evenly across active reviewers. Reviewers already assigned stay as they are, and
        nobody gets an abstract they have a conflict of interest with.
      </p>
      <FormField label="Reviewers per abstract" htmlFor="reviewers-per-abstract">
        <Select value={perAbstract} onValueChange={(value) => setPerAbstract(value ?? 1)}>
          <SelectTrigger id="reviewers-per-abstract" className="w-full sm:w-48">
            <SelectValue>{reviewers(perAbstract)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {COUNTS.map((count) => (
              <SelectItem key={count} value={count}>
                {reviewers(count)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField label="Due date (optional)" htmlFor="auto-assign-due-date">
        <Input
          id="auto-assign-due-date"
          type="date"
          className="sm:w-48"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
      </FormField>
      <Button type="submit" disabled={autoAssign.isPending}>
        {autoAssign.isPending ? 'Assigning…' : 'Assign automatically'}
      </Button>
    </form>
  );
}
