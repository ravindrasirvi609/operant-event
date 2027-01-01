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
import { useAddReviewer } from '@/hooks/use-reviewers';
import { ApiError } from '@/lib/api/backend';
import { errorMessage } from '@/lib/api/error-message';

const schema = z.object({ email: z.string().trim().pipe(z.email('Enter a valid email address.')) });

interface AddReviewerDialogProps {
  organizationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddReviewerDialog({ organizationId, open, onOpenChange }: AddReviewerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <AddReviewerForm organizationId={organizationId} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddReviewerForm({ organizationId, onClose }: { organizationId: string; onClose: () => void }) {
  const addReviewer = useAddReviewer(organizationId);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  async function onSubmit({ email }: z.infer<typeof schema>) {
    try {
      await addReviewer.mutateAsync({ email });
      toast.success(`${email} added as a reviewer`);
      onClose();
    } catch (error) {
      setError('email', { message: whyNotAdded(error) });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Add reviewer</DialogTitle>
        <DialogDescription>They need an account first. Use the email they sign in with.</DialogDescription>
      </DialogHeader>
      <FormField label="Email" htmlFor="reviewer-email" error={errors.email?.message}>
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
  return status === 409 ? 'This person is already a reviewer.' : errorMessage(error, 'They were not added. Try again.');
}
