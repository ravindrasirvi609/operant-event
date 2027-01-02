'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useForceSubmitAbstract } from '@/hooks/use-organizer-abstracts';
import { errorMessage } from '@/lib/api/error-message';

export function ForceSubmitButton({ conferenceId, abstractId }: { conferenceId: string; abstractId: string }) {
  const [open, setOpen] = useState(false);
  const forceSubmit = useForceSubmitAbstract(conferenceId);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Submit for author
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Submit this draft for the author?"
        description="It is submitted as it stands now, even if the deadline has passed."
        confirmLabel="Submit for author"
        confirmVariant="default"
        isConfirming={forceSubmit.isPending}
        onConfirm={() =>
          forceSubmit.mutate(abstractId, {
            onSuccess: () => {
              toast.success('Abstract submitted');
              setOpen(false);
            },
            onError: (error) => toast.error(errorMessage(error, 'The abstract was not submitted. Try again.')),
          })
        }
      />
    </>
  );
}
