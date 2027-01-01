'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPut } from '@/lib/api/client';
import type { EmailTemplate } from '@/lib/notifications/types';

const templatesQueryKey = (organizationId: string) => ['organizations', organizationId, 'email-templates'];

export function useEmailTemplates(organizationId: string) {
  return useQuery({
    queryKey: templatesQueryKey(organizationId),
    queryFn: () => apiGet<EmailTemplate[]>('email-templates'),
    enabled: Boolean(organizationId),
  });
}

/** A built-in text has no id yet; saving it creates the organization's own. */
export function useSaveEmailTemplate(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ template, subject, body }: { template: EmailTemplate; subject: string; body: string }) =>
      apiPut(`email-templates/${template.id ?? `events/${template.event}`}`, { subject, body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: templatesQueryKey(organizationId) }),
  });
}
