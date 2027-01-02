'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateMyProfile } from '@/hooks/use-my-events';
import { errorMessage } from '@/lib/api/error-message';
import type { MyTalks } from '@/lib/my-events/types';

const text = (maximum: number) => z.string().trim().max(maximum, `Use at most ${maximum} characters.`);

const schema = z.object({
  name: text(200).min(1, 'Enter your name.'),
  designation: text(200),
  institution: text(200),
  country: text(100),
  bio: text(3000),
});

/** The sheet is closed without a profile. */
export function ProfileSheet({ profile, onClose }: { profile: MyTalks | undefined; onClose: () => void }) {
  return (
    <Sheet open={Boolean(profile)} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {profile ? <ProfileForm key={profile.id} profile={profile} onClose={onClose} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function ProfileForm({ profile, onClose }: { profile: MyTalks; onClose: () => void }) {
  const updateProfile = useUpdateMyProfile(profile.id);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: profile.name,
      designation: profile.designation ?? '',
      institution: profile.institution ?? '',
      country: profile.country ?? '',
      bio: profile.bio ?? '',
    },
  });

  const save = handleSubmit((values) =>
    updateProfile.mutate(values, {
      onSuccess: () => {
        toast.success('Profile saved');
        onClose();
      },
      onError: (error) => toast.error(errorMessage(error, 'Your profile was not saved. Try again.')),
    }),
  );

  return (
    <form onSubmit={save} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>Your speaker profile</SheetTitle>
        <SheetDescription>Everyone can see this in the programme of {profile.conference.name}.</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 px-4">
        <FormField label="Name" htmlFor="talks-name" error={errors.name?.message}>
          <Input id="talks-name" autoComplete="name" aria-invalid={Boolean(errors.name)} {...register('name')} />
        </FormField>
        <FormField label="Designation" htmlFor="talks-designation" error={errors.designation?.message}>
          <Input id="talks-designation" {...register('designation')} />
        </FormField>
        <FormField label="Institution" htmlFor="talks-institution" error={errors.institution?.message}>
          <Input id="talks-institution" {...register('institution')} />
        </FormField>
        <FormField label="Country" htmlFor="talks-country" error={errors.country?.message}>
          <Input id="talks-country" autoComplete="country-name" {...register('country')} />
        </FormField>
        <FormField label="Bio" htmlFor="talks-bio" error={errors.bio?.message}>
          <Textarea id="talks-bio" rows={6} {...register('bio')} />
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
