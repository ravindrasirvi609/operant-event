'use client';

import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateReviewerProfile } from '@/hooks/use-reviewers';
import { errorMessage } from '@/lib/api/error-message';
import { personName } from '@/lib/reviewers/summary';
import type { Reviewer } from '@/lib/reviewers/types';

interface ReviewerProfileSheetProps {
  organizationId: string;
  /** The reviewer being edited; the sheet is closed without one. */
  reviewer: Reviewer | undefined;
  onClose: () => void;
}

export function ReviewerProfileSheet({ organizationId, reviewer, onClose }: ReviewerProfileSheetProps) {
  return (
    <Sheet open={Boolean(reviewer)} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {reviewer ? (
          <ProfileForm key={reviewer.id} organizationId={organizationId} reviewer={reviewer} onClose={onClose} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function ProfileForm({ organizationId, reviewer, onClose }: ReviewerProfileSheetProps & { reviewer: Reviewer }) {
  const updateProfile = useUpdateReviewerProfile(organizationId);
  const { profile } = reviewer;
  const { register, handleSubmit } = useForm({
    defaultValues: {
      institution: profile?.institution ?? '',
      designation: profile?.designation ?? '',
      bio: profile?.bio ?? '',
      expertise: (profile?.expertise ?? []).join(', '),
      keywords: (profile?.keywords ?? []).join(', '),
    },
  });

  // Blank text is sent as it is, so that a field can be cleared.
  const save = handleSubmit((values) =>
    updateProfile.mutate(
      {
        reviewerId: reviewer.id,
        input: {
          institution: values.institution.trim(),
          designation: values.designation.trim(),
          bio: values.bio.trim(),
          expertise: toList(values.expertise),
          keywords: toList(values.keywords),
        },
      },
      {
        onSuccess: () => {
          toast.success('Profile saved');
          onClose();
        },
        onError: (error) => toast.error(errorMessage(error, 'The profile was not saved. Try again.')),
      },
    ),
  );

  return (
    <form onSubmit={save} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{personName(reviewer.user)}</SheetTitle>
        <SheetDescription>Helps you match abstracts to the right reviewer.</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 px-4">
        <FormField label="Institution" htmlFor="profile-institution">
          <Input id="profile-institution" {...register('institution')} />
        </FormField>
        <FormField label="Designation" htmlFor="profile-designation">
          <Input id="profile-designation" {...register('designation')} />
        </FormField>
        <FormField label="Expertise, separated by commas" htmlFor="profile-expertise">
          <Input id="profile-expertise" placeholder="Cardiology, Public health" {...register('expertise')} />
        </FormField>
        <FormField label="Keywords, separated by commas" htmlFor="profile-keywords">
          <Input id="profile-keywords" {...register('keywords')} />
        </FormField>
        <FormField label="Bio" htmlFor="profile-bio">
          <Textarea id="profile-bio" rows={5} {...register('bio')} />
        </FormField>
      </div>
      <SheetFooter>
        <Button type="submit" disabled={updateProfile.isPending}>
          {updateProfile.isPending ? 'Saving…' : 'Save profile'}
        </Button>
      </SheetFooter>
    </form>
  );
}

const toList = (text: string) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
