'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { useActiveOrganization } from '@/hooks/use-active-organization';
import { useAddReviewer, useOrganizationReviewers } from '@/hooks/use-reviewers';
import { ApiError } from '@/lib/api/backend';
import { errorMessage } from '@/lib/api/error-message';
import { personName } from '@/lib/reviewers/summary';
import type { Reviewer } from '@/lib/reviewers/types';

const schema = z.object({ email: z.string().trim().pipe(z.email('Enter a valid email address.')) });

interface AddReviewerDialogProps {
  conferenceId: string;
  /** Who reviews for this event already. */
  current: Reviewer[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddReviewerDialog({ conferenceId, current, open, onOpenChange }: AddReviewerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add reviewer</DialogTitle>
          <DialogDescription>They will review for this event only.</DialogDescription>
        </DialogHeader>
        <KnownReviewers conferenceId={conferenceId} current={current} />
        <AddReviewerForm conferenceId={conferenceId} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** People who review for another event of the organization, to add without typing. */
function KnownReviewers({ conferenceId, current }: { conferenceId: string; current: Reviewer[] }) {
  const { activeOrgId } = useActiveOrganization();
  const addReviewer = useAddReviewer(conferenceId);
  const { data: all = [] } = useOrganizationReviewers(activeOrgId ?? '');
  const here = new Set(current.map(({ id }) => id));
  const others = all.filter(({ id, status }) => status === 'ACTIVE' && !here.has(id));

  if (others.length === 0) {
    return null;
  }
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">From your other events</h3>
      <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
        {others.map(({ id, userId, user }) => {
          const name = personName(user);
          return (
            <li key={id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium break-words">{name}</p>
                {user?.email && user.email !== name ? (
                  <p className="break-all text-muted-foreground">{user.email}</p>
                ) : null}
              </div>
              <Button
                variant="outline"
                size="sm"
                aria-label={`Add ${name}`}
                disabled={addReviewer.isPending}
                onClick={() =>
                  addReviewer.mutate(
                    { userId },
                    {
                      onSuccess: () => toast.success(`${name} added to this event`),
                      onError: (error) => toast.error(whyNotAdded(error)),
                    },
                  )
                }
              >
                Add
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AddReviewerForm({ conferenceId, onClose }: { conferenceId: string; onClose: () => void }) {
  const addReviewer = useAddReviewer(conferenceId);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  async function onSubmit({ email }: z.infer<typeof schema>) {
    try {
      await addReviewer.mutateAsync({ email });
      toast.success(`${email} added to this event`);
      onClose();
    } catch (error) {
      setError('email', { message: whyNotAdded(error) });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
      <FormField label="Email they sign in with" htmlFor="reviewer-email" error={errors.email?.message}>
        <Input
          id="reviewer-email"
          type="email"
          autoComplete="off"
          aria-invalid={Boolean(errors.email)}
          {...register('email')}
        />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Adding…' : 'Add reviewer'}
        </Button>
      </DialogFooter>
    </form>
  );
}

function whyNotAdded(error: unknown): string {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 404) {
    return 'No account uses this email. Ask them to sign up, then add them here.';
  }
  return status === 409 ? 'This person already reviews for this event.' : errorMessage(error, 'They were not added. Try again.');
}
