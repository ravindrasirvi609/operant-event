'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useRecordDecision, useRequestRevision } from '@/hooks/use-decisions';
import { errorMessage } from '@/lib/api/error-message';
import type { DecisionType } from '@/lib/reviewers/types';

/** The author is notified of every decision, with the reason unless the abstract is accepted. */
const CHOICES: { value: DecisionType; label: string; hint: string; reasonLabel: string; action: string; done: string }[] = [
  {
    value: 'ACCEPTED',
    label: 'Accept',
    hint: 'The author is notified.',
    reasonLabel: 'Private note (optional)',
    action: 'Accept abstract',
    done: 'Abstract accepted',
  },
  {
    value: 'REVISION_REQUIRED',
    label: 'Ask for a revision',
    hint: 'The author is notified with your reason and can edit and resubmit.',
    reasonLabel: 'What should change',
    action: 'Ask for revision',
    done: 'Revision requested',
  },
  {
    value: 'WAITLISTED',
    label: 'Waitlist',
    hint: 'The author is notified, with your reason if you give one.',
    reasonLabel: 'Reason for the author (optional)',
    action: 'Waitlist abstract',
    done: 'Abstract waitlisted',
  },
  {
    value: 'REJECTED',
    label: 'Reject',
    hint: 'The author is notified, with your reason if you give one.',
    reasonLabel: 'Reason for the author (optional)',
    action: 'Reject abstract',
    done: 'Abstract rejected',
  },
];

export function DecisionForm({ abstractId, onDone }: { abstractId: string; onDone: () => void }) {
  const [decision, setDecision] = useState<DecisionType | null>(null);
  const [reason, setReason] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reasonError, setReasonError] = useState<string>();
  const recordDecision = useRecordDecision(abstractId);
  const requestRevision = useRequestRevision(abstractId);
  const choice = CHOICES.find(({ value }) => value === decision);
  const isRevision = decision === 'REVISION_REQUIRED';
  const isSaving = recordDecision.isPending || requestRevision.isPending;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!choice) {
      return;
    }
    const text = reason.trim();
    if (isRevision && !text) {
      setReasonError('Tell the author what to change.');
      return;
    }
    const outcome = {
      onSuccess: () => {
        toast.success(choice.done);
        onDone();
      },
      onError: (error: Error) => toast.error(errorMessage(error, 'The decision was not saved. Try again.')),
    };
    // Blank fields are left out: the API refuses an empty date.
    if (isRevision) {
      requestRevision.mutate({ reason: text, dueDate: dueDate || undefined }, outcome);
    } else {
      recordDecision.mutate({ decision: choice.value, reason: text || undefined }, outcome);
    }
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <RadioGroup
            aria-label="Decision"
            className="gap-3"
            value={decision}
            onValueChange={(value) => {
              setDecision(value as DecisionType);
              setReasonError(undefined);
            }}
          >
            {CHOICES.map(({ value, label, hint }) => (
              <label
                key={value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-data-checked:border-primary has-data-checked:bg-primary/5"
              >
                <RadioGroupItem
                  value={value}
                  aria-labelledby={`decision-${value}`}
                  aria-describedby={`decision-${value}-hint`}
                  className="mt-0.5"
                />
                <span>
                  <span id={`decision-${value}`} className="block font-medium">
                    {label}
                  </span>
                  <span id={`decision-${value}-hint`} className="block text-muted-foreground">
                    {hint}
                  </span>
                </span>
              </label>
            ))}
          </RadioGroup>

          {choice ? (
            <>
              <FormField
                label={choice.reasonLabel}
                htmlFor="decision-reason"
                error={reasonError}
              >
                <Textarea
                  id="decision-reason"
                  rows={4}
                  aria-invalid={Boolean(reasonError)}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setReasonError(undefined);
                  }}
                />
              </FormField>
              {isRevision ? (
                <FormField label="Resubmit by (optional)" htmlFor="revision-due-date">
                  <Input
                    id="revision-due-date"
                    type="date"
                    className="sm:w-48"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </FormField>
              ) : null}
            </>
          ) : null}

          <Button
            type="submit"
            variant={decision === 'REJECTED' ? 'destructive' : 'default'}
            disabled={!choice || isSaving}
          >
            {isSaving ? 'Saving…' : (choice?.action ?? 'Choose a decision')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
