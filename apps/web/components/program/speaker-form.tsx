'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api/error-message';
import type { Speaker } from '@/lib/program/types';

const isEmail = (value: string) => z.email().safeParse(value).success;

const speakerSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || isEmail(value), 'Enter a valid email address.'),
  designation: z.string().trim(),
  institution: z.string().trim(),
  country: z.string().trim(),
  bio: z.string().trim(),
});

type SpeakerValues = z.infer<typeof speakerSchema>;

interface SpeakerFormProps {
  /** Left out for a new speaker. */
  speaker?: Speaker;
  submitLabel: string;
  onSave: (values: SpeakerValues) => Promise<unknown>;
  onCancel?: () => void;
}

export function SpeakerForm({ speaker, submitLabel, onSave, onCancel }: SpeakerFormProps) {
  const id = useId();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SpeakerValues>({
    resolver: zodResolver(speakerSchema),
    defaultValues: {
      name: speaker?.name ?? '',
      email: speaker?.email ?? '',
      designation: speaker?.designation ?? '',
      institution: speaker?.institution ?? '',
      country: speaker?.country ?? '',
      bio: speaker?.bio ?? '',
    },
  });

  async function onSubmit(values: SpeakerValues) {
    try {
      await onSave(values);
      reset();
    } catch (error) {
      toast.error(errorMessage(error, 'The speaker was not saved. Try again.'));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      <FormField label="Name" htmlFor={`${id}-name`} error={errors.name?.message}>
        <Input id={`${id}-name`} aria-invalid={Boolean(errors.name)} {...register('name')} />
      </FormField>
      <FormField label="Email (optional)" htmlFor={`${id}-email`} error={errors.email?.message}>
        <Input
          id={`${id}-email`}
          type="email"
          autoComplete="off"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={`${id}-email-hint`}
          {...register('email')}
        />
        <p id={`${id}-email-hint`} className="text-sm text-muted-foreground">
          With it they see their sessions and edit their profile after signing in. It is never shown in the programme.
        </p>
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Designation (optional)" htmlFor={`${id}-designation`}>
          <Input id={`${id}-designation`} {...register('designation')} />
        </FormField>
        <FormField label="Institution (optional)" htmlFor={`${id}-institution`}>
          <Input id={`${id}-institution`} {...register('institution')} />
        </FormField>
      </div>
      <FormField label="Country (optional)" htmlFor={`${id}-country`}>
        <Input id={`${id}-country`} {...register('country')} />
      </FormField>
      <FormField label="Bio (optional)" htmlFor={`${id}-bio`}>
        <Textarea id={`${id}-bio`} rows={3} {...register('bio')} />
      </FormField>
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
