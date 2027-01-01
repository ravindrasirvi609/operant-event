'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { TemplatePreview } from '@/components/notifications/template-preview';
import { useSaveEmailTemplate } from '@/hooks/use-email-templates';
import type { EmailTemplate } from '@/lib/notifications/types';

export function EmailTemplateEditor({
  organizationId,
  template,
}: {
  organizationId: string;
  template: EmailTemplate;
}) {
  const saveTemplate = useSaveEmailTemplate(organizationId);
  const fieldId = `${template.conferenceId ?? 'all'}-${template.event}`;
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [saved, setSaved] = useState(false);

  function handleSave() {
    setSaved(false);
    saveTemplate.mutate({ template, subject, body }, { onSuccess: () => setSaved(true) });
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3">
        <FormField label="Subject" htmlFor={`template-subject-${fieldId}`}>
          <Input id={`template-subject-${fieldId}`} value={subject} onChange={(event) => setSubject(event.target.value)} />
        </FormField>
        <FormField label="Body" htmlFor={`template-body-${fieldId}`}>
          <textarea
            id={`template-body-${fieldId}`}
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm"
            rows={8}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </FormField>
        <p className="text-xs text-muted-foreground">
          You can use: {template.variables.map((name) => `{{${name}}}`).join(', ')}
        </p>
        {saveTemplate.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {saveTemplate.error.message}
          </p>
        ) : null}
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={saveTemplate.isPending} onClick={handleSave}>
            {saveTemplate.isPending ? 'Saving…' : 'Save'}
          </Button>
          {saved ? <span className="text-sm text-muted-foreground">Saved.</span> : null}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">Preview</p>
        <TemplatePreview text={subject} />
        <TemplatePreview text={body} />
      </div>
    </div>
  );
}
