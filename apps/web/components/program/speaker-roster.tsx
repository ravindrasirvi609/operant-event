'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { SpeakerForm } from '@/components/program/speaker-form';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBadge } from '@/components/ui/status-badge';
import { useCreateSpeaker, useDeleteSpeaker, useSpeakers, useUpdateSpeaker } from '@/hooks/use-speakers';
import { errorMessage } from '@/lib/api/error-message';
import type { Speaker } from '@/lib/program/types';

export function SpeakerRoster({ conferenceId }: { conferenceId: string }) {
  const speakersQuery = useSpeakers(conferenceId);
  const createSpeaker = useCreateSpeaker(conferenceId);
  const updateSpeaker = useUpdateSpeaker(conferenceId);
  const deleteSpeaker = useDeleteSpeaker(conferenceId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    <div className="max-w-2xl space-y-8">
      <AsyncBoundary query={speakersQuery} empty={<p className="text-sm text-muted-foreground">No speakers yet.</p>}>
        {(speakers) => (
          <>
            <ul className="divide-y rounded-lg border">
              {speakers.map((speaker) => (
                <li key={speaker.id} className="p-4">
                  {editingId === speaker.id ? (
                    <SpeakerForm
                      speaker={speaker}
                      submitLabel="Save"
                      onSave={async (input) => {
                        await updateSpeaker.mutateAsync({ speakerId: speaker.id, input });
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <SpeakerItem
                      speaker={speaker}
                      onEdit={() => setEditingId(speaker.id)}
                      onRemove={() => setDeletingId(speaker.id)}
                    />
                  )}
                </li>
              ))}
            </ul>
            <ConfirmDialog
              open={deletingId !== null}
              onOpenChange={(open) => !open && setDeletingId(null)}
              title="Remove this speaker?"
              description="This also clears them from any session's speaker roster and chair/co-chair assignment."
              confirmLabel="Remove"
              isConfirming={deleteSpeaker.isPending}
              onConfirm={() => {
                if (deletingId) {
                  deleteSpeaker.mutate(deletingId, {
                    onSuccess: () => setDeletingId(null),
                    onError: (error) => toast.error(errorMessage(error, 'The speaker was not removed. Try again.')),
                  });
                }
              }}
            />
          </>
        )}
      </AsyncBoundary>
      <section className="space-y-3">
        <h3 className="font-semibold">Add a speaker</h3>
        <SpeakerForm submitLabel="Add speaker" onSave={(input) => createSpeaker.mutateAsync(input)} />
      </section>
    </div>
  );
}

interface SpeakerItemProps {
  speaker: Speaker;
  onEdit: () => void;
  onRemove: () => void;
}

function SpeakerItem({ speaker, onEdit, onRemove }: SpeakerItemProps) {
  const position = [speaker.designation, speaker.institution, speaker.country].filter(Boolean).join(', ');
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium break-words">{speaker.name}</p>
          <AccountState speaker={speaker} />
        </div>
        {position ? <p className="break-words text-muted-foreground">{position}</p> : null}
        {speaker.email ? <p className="break-all text-muted-foreground">{speaker.email}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="outline" size="sm" aria-label={`Edit ${speaker.name}`} onClick={onEdit}>
          Edit
        </Button>
        <Button variant="ghost" size="sm" aria-label={`Remove ${speaker.name}`} onClick={onRemove}>
          Remove
        </Button>
      </div>
    </div>
  );
}

/** Whether the speaker can see their own sessions. */
function AccountState({ speaker: { userId, email } }: { speaker: Speaker }) {
  if (userId) {
    return <StatusBadge tone="success">Has an account</StatusBadge>;
  }
  return email ? (
    <StatusBadge tone="warning">No confirmed account yet</StatusBadge>
  ) : (
    <StatusBadge tone="neutral">No email</StatusBadge>
  );
}
