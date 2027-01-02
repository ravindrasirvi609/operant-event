'use client';

import { use, useState } from 'react';
import { toast } from 'sonner';
import { AbstractWizard } from '@/components/abstracts/abstract-wizard';
import { AbstractStatusBadge } from '@/components/abstracts/abstract-status-badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useMyAbstract, useMyAbstractDetail, useWithdrawAbstract } from '@/hooks/use-abstracts';
import { SUBMISSION_TYPE_LABELS } from '@/lib/abstracts/labels';
import { EDITABLE_STATUSES, WITHDRAWABLE_STATUSES } from '@/lib/abstracts/types';
import { errorMessage } from '@/lib/api/error-message';
import { formatDateTime } from '@/lib/format/date';

export default function MyAbstractDetailPage({ params }: { params: Promise<{ abstractId: string }> }) {
  const { abstractId } = use(params);
  const abstractQuery = useMyAbstract(abstractId);
  const withdrawAbstract = useWithdrawAbstract(abstractId);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  return (
    <AsyncBoundary
      query={abstractQuery}
      isEmpty={(abstract) => !abstract}
      empty={<p className="text-sm text-muted-foreground">Abstract not found.</p>}
    >
      {(abstract) => {
        const a = abstract!;
        if (editing) {
          return <EditAbstract abstractId={a.id} />;
        }

        const canEdit = EDITABLE_STATUSES.includes(a.status);
        const canWithdraw = WITHDRAWABLE_STATUSES.includes(a.status);

        return (
          <div className="max-w-xl space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold">{a.title}</h1>
              <AbstractStatusBadge status={a.status} />
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">Submission number</dt>
              <dd>{a.submissionNumber ?? '—'}</dd>
              <dt className="text-muted-foreground">Type</dt>
              <dd>{SUBMISSION_TYPE_LABELS[a.submissionType]}</dd>
              <dt className="text-muted-foreground">Submitted at</dt>
              <dd>{a.submittedAt ? formatDateTime(a.submittedAt) : 'Not yet submitted'}</dd>
            </dl>
            <div className="flex gap-2">
              {canEdit ? (
                <Button onClick={() => setEditing(true)}>
                  {a.status === 'REVISION_REQUIRED' ? 'Revise & resubmit' : 'Continue editing'}
                </Button>
              ) : null}
              {canWithdraw ? (
                <Button variant="outline" onClick={() => setWithdrawOpen(true)}>
                  Withdraw
                </Button>
              ) : null}
            </div>
            <ConfirmDialog
              open={withdrawOpen}
              onOpenChange={setWithdrawOpen}
              title="Withdraw this abstract?"
              description="You cannot undo this."
              confirmLabel="Withdraw"
              isConfirming={withdrawAbstract.isPending}
              onConfirm={() =>
                withdrawAbstract.mutate(undefined, {
                  onSuccess: () => {
                    toast.success('Abstract withdrawn');
                    setWithdrawOpen(false);
                  },
                  onError: (error) => toast.error(errorMessage(error, 'The abstract was not withdrawn. Try again.')),
                })
              }
            />
          </div>
        );
      }}
    </AsyncBoundary>
  );
}

function EditAbstract({ abstractId }: { abstractId: string }) {
  return (
    <AsyncBoundary query={useMyAbstractDetail(abstractId)}>
      {(abstract) => <AbstractWizard conferenceId={abstract.conferenceId} existing={abstract} />}
    </AsyncBoundary>
  );
}
