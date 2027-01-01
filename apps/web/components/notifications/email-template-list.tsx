'use client';

import { useState } from 'react';
import { EmailTemplateEditor } from '@/components/notifications/email-template-editor';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { useConferences } from '@/hooks/use-conferences';
import { useEmailTemplates } from '@/hooks/use-email-templates';
import type { EmailTemplate } from '@/lib/notifications/types';

const EVENT_LABELS: Record<string, string> = {
  'abstract.submitted': 'Abstract submitted',
  'abstract.revision_required': 'Abstract needs revision',
  'abstract.accepted': 'Abstract accepted',
  'abstract.waitlisted': 'Abstract waitlisted',
  'abstract.rejected': 'Abstract rejected',
  'review.assigned': 'Review assigned',
  'review.due': 'Review due soon',
  'payment.succeeded': 'Payment received',
  'payment.rejected': 'Payment rejected',
  'payment.refunded': 'Order refunded',
  'certificate.issued': 'Certificate issued',
  'conference.feedback_submitted': 'Feedback received',
  'conference.reminder': 'Conference reminder',
};

export function EmailTemplateList({ organizationId }: { organizationId: string }) {
  const templatesQuery = useEmailTemplates(organizationId);
  const conferencesQuery = useConferences();
  const conferenceNames = new Map(conferencesQuery.data?.map(({ id, name }) => [id, name]));

  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-sm text-muted-foreground">
        These messages are sent by email and shown under Notifications. Edit any of them to use your own words.
      </p>
      <AsyncBoundary query={templatesQuery}>
        {(templates) => {
          const overrides = templates.filter(({ conferenceId }) => conferenceId !== null);
          return (
            <div className="space-y-8">
              <ul className="space-y-2">
                {templates
                  .filter(({ conferenceId }) => conferenceId === null)
                  .map((template) => (
                    <TemplateRow key={template.event} organizationId={organizationId} template={template} />
                  ))}
              </ul>
              {overrides.length > 0 ? (
                <section className="space-y-3 border-t pt-6">
                  <h2 className="text-sm font-semibold">For one conference only</h2>
                  <ul className="space-y-2">
                    {overrides.map((template) => (
                      <TemplateRow
                        key={template.id}
                        organizationId={organizationId}
                        template={template}
                        conferenceName={conferenceNames.get(template.conferenceId!)}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          );
        }}
      </AsyncBoundary>
    </div>
  );
}

function TemplateRow({
  organizationId,
  template,
  conferenceName,
}: {
  organizationId: string;
  template: EmailTemplate;
  conferenceName?: string;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="rounded-lg border p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">
          {[EVENT_LABELS[template.event] ?? template.event, conferenceName].filter(Boolean).join(' · ')}
        </span>
        <Button variant="outline" size="sm" onClick={() => setEditing(!editing)}>
          {editing ? 'Close' : 'Edit'}
        </Button>
      </div>
      {editing ? (
        <div className="mt-3">
          <EmailTemplateEditor organizationId={organizationId} template={template} />
        </div>
      ) : null}
    </li>
  );
}
