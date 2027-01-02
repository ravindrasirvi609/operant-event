'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPatch } from '@/lib/api/client';
import type { OrganizationPlan, PlanSettings } from '@/lib/organizations/plan';

const planKey = (organizationId: string) => ['organizations', organizationId, 'plan'];

export function useOrganizationPlan(organizationId: string) {
  return useQuery({
    queryKey: planKey(organizationId),
    queryFn: () => apiGet<OrganizationPlan>(`organizations/${organizationId}/plan`),
  });
}

/** Platform Super Admin only. */
export function useUpdatePlan(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: PlanSettings) =>
      apiPatch<OrganizationPlan>(`organizations/${organizationId}/plan`, settings),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['organizations'] }),
  });
}
