'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePublishConference } from '@/hooks/use-conferences';
import { errorMessage } from '@/lib/api/error-message';
import type { ConferenceStatus } from '@/lib/conferences/types';

/** Renders nothing once the conference is published. */
export function PublishConferenceButton({ conferenceId, status }: { conferenceId: string; status: ConferenceStatus }) {
  const [open, setOpen] = useState(false);
  const publish = usePublishConference(conferenceId);

  if (status !== 'DRAFT') {
    return null;
  }

  async function handlePublish() {
    try {
      await publish.mutateAsync();
      toast.success('Conference published');
    } catch (error) {
      toast.error(errorMessage(error, 'The conference was not published. Try again.'));
    }
    setOpen(false);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Publish conference</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Publish this conference?"
        description="Participants will be able to see it straight away."
        confirmLabel="Publish"
        confirmVariant="default"
        isConfirming={publish.isPending}
        onConfirm={handlePublish}
      />
    </>
  );
}
