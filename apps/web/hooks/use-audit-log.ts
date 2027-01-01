'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  newValues: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string; email: string } | null;
}

export function useAuditLog(organizationId: string, page: number) {
  return useQuery({
    queryKey: ['organizations', organizationId, 'audit-log', page],
    queryFn: () => apiGet<Page<AuditLogEntry>>(`audit-log?page=${page}`),
    placeholderData: keepPreviousData,
  });
}
