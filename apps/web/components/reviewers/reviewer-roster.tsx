'use client';

import { Pencil, Plus, Trash2, UserRoundSearch } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { AddReviewerDialog } from '@/components/reviewers/add-reviewer-dialog';
import { ReviewerProfileSheet } from '@/components/reviewers/reviewer-profile-sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, NoMatches } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/status-badge';
import { useConferenceReviewers, useRemoveReviewer } from '@/hooks/use-reviewers';
import { errorMessage } from '@/lib/api/error-message';
import { personName } from '@/lib/reviewers/summary';
import type { Reviewer } from '@/lib/reviewers/types';

export function ReviewerRoster({ conferenceId }: { conferenceId: string }) {
  const reviewersQuery = useConferenceReviewers(conferenceId);
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Reviewer | null>(null);
  const addButton = (
    <Button onClick={() => setIsAdding(true)}>
      <Plus aria-hidden="true" /> Add reviewer
    </Button>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        These people review for this event only. Add them to your other events separately.
      </p>
      <AsyncBoundary
        query={reviewersQuery}
        empty={
          <EmptyState
            icon={UserRoundSearch}
            title="No reviewers yet"
            description="Add people to this event, then assign abstracts to them."
            action={addButton}
          />
        }
      >
        {(reviewers) => {
          const shown = reviewers.filter((reviewer) => searchText(reviewer).includes(search.trim().toLowerCase()));
          return (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Input
                  type="search"
                  aria-label="Search reviewers"
                  placeholder="Name, email, institution or expertise"
                  className="sm:max-w-sm"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                {addButton}
              </div>
              {shown.length === 0 ? (
                <NoMatches
                  title="No reviewers match"
                  description="Try another name, institution or area of expertise."
                  onClear={() => setSearch('')}
                />
              ) : (
                <ul className="divide-y rounded-xl border">
                  {shown.map((reviewer) => (
                    <ReviewerItem
                      key={reviewer.id}
                      reviewer={reviewer}
                      onEdit={() => setEditingId(reviewer.id)}
                      onRemove={() => setRemoving(reviewer)}
                    />
                  ))}
                </ul>
              )}
              <ReviewerProfileSheet
                reviewer={reviewers.find(({ id }) => id === editingId)}
                onClose={() => setEditingId(null)}
              />
            </div>
          );
        }}
      </AsyncBoundary>
      <AddReviewerDialog
        conferenceId={conferenceId}
        current={reviewersQuery.data ?? []}
        open={isAdding}
        onOpenChange={setIsAdding}
      />
      <RemoveReviewerDialog conferenceId={conferenceId} reviewer={removing} onClose={() => setRemoving(null)} />
    </div>
  );
}

interface RemoveReviewerDialogProps {
  conferenceId: string;
  reviewer: Reviewer | null;
  onClose: () => void;
}

function RemoveReviewerDialog({ conferenceId, reviewer, onClose }: RemoveReviewerDialogProps) {
  const removeReviewer = useRemoveReviewer(conferenceId);
  const name = personName(reviewer?.user);

  function close() {
    removeReviewer.reset();
    onClose();
  }

  return (
    <ConfirmDialog
      open={reviewer !== null}
      onOpenChange={(open) => (open ? undefined : close())}
      title={`Remove ${name} from this event?`}
      description="Finished reviews stay. At your other events nothing changes."
      confirmLabel="Remove"
      isConfirming={removeReviewer.isPending}
      onConfirm={() => {
        if (reviewer) {
          removeReviewer.mutate(reviewer.id, {
            onSuccess: () => {
              toast.success(`${name} removed from this event`);
              close();
            },
          });
        }
      }}
    >
      {removeReviewer.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(removeReviewer.error, 'They were not removed. Try again.')}
        </p>
      ) : null}
    </ConfirmDialog>
  );
}

const searchText = ({ user, profile }: Reviewer) =>
  [
    personName(user),
    user?.email,
    profile?.institution,
    profile?.designation,
    ...(profile?.expertise ?? []),
    ...(profile?.keywords ?? []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

interface ReviewerItemProps {
  reviewer: Reviewer;
  onEdit: () => void;
  onRemove: () => void;
}

function ReviewerItem({ reviewer, onEdit, onRemove }: ReviewerItemProps) {
  const { user, profile, status } = reviewer;
  const name = personName(user);
  const role = [profile?.designation, profile?.institution].filter(Boolean).join(', ');

  return (
    <li className="flex items-start gap-4 p-4 text-sm">
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-2 md:grid-cols-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-medium break-words">{name}</h2>
            {status === 'ACTIVE' ? null : (
              <StatusBadge tone="neutral">{status.charAt(0) + status.slice(1).toLowerCase().replaceAll('_', ' ')}</StatusBadge>
            )}
          </div>
          {user?.email && user.email !== name ? <p className="break-all text-muted-foreground">{user.email}</p> : null}
        </div>
        <div className="min-w-0 space-y-2">
          {role ? <p className="break-words">{role}</p> : null}
          {profile?.expertise.length ? (
            <ul aria-label="Expertise" className="flex flex-wrap gap-1.5">
              {profile.expertise.map((item) => (
                <li key={item}>
                  <Badge variant="outline" className="h-auto max-w-full whitespace-normal">
                    {item}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
          {!role && !profile?.expertise.length ? <p className="text-muted-foreground">No profile yet</p> : null}
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${name}`} onClick={onEdit}>
          <Pencil aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${name}`} onClick={onRemove}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
