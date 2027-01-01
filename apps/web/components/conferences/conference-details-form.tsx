'use client';

import { toast } from 'sonner';
import { ConferenceForm, conferenceToFormValues, type ConferenceFormValues } from '@/components/conferences/conference-form';
import { useUpdateConference } from '@/hooks/use-conferences';
import { errorMessage } from '@/lib/api/error-message';
import type { Conference } from '@/lib/conferences/types';

export function ConferenceDetailsForm({ conference }: { conference: Conference }) {
  const updateConference = useUpdateConference(conference.id);

  async function handleSave(values: ConferenceFormValues) {
    try {
      await updateConference.mutateAsync(values);
      toast.success('Changes saved');
    } catch (error) {
      toast.error(errorMessage(error, 'The changes were not saved. Try again.'));
    }
  }

  return (
    <ConferenceForm
      defaultValues={conferenceToFormValues(conference)}
      onSubmit={handleSave}
      submitLabel="Save changes"
    />
  );
}
