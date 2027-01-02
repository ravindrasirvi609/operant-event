import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useOrganization } from '@/session/organization-provider';
import type { Permission } from '@/lib/permissions';
import { api } from '.';
import { nextPage } from './events';
import { OFFLINE } from './query-client';
import type {
  Abstract,
  AbstractAssignment,
  AbstractContent,
  CheckinInput,
  CheckinResult,
  Conference,
  ConferenceCertificate,
  ConferenceOverview,
  ConferenceStatus,
  Decision,
  ListedCheckin,
  OrganizerOrder,
  Page,
  ProgramSession,
  Registrant,
  RegistrationStatus,
  Reviewer,
} from './types';

/** Every organizer call names the organization, and so does what is remembered of its answer. */
function useScope() {
  const { active } = useOrganization();
  const organizationId = active?.id;
  return { organizationId, key: (...parts: unknown[]) => ['organizer', organizationId, ...parts] };
}

function useOrganizerQuery<T>(
  parts: unknown[],
  path: string,
  options: { enabled?: boolean; offline?: boolean } = {},
) {
  const { organizationId, key } = useScope();
  return useQuery({
    queryKey: key(...parts),
    queryFn: () => api.get<T>(path, { organizationId }),
    enabled: organizationId !== undefined && options.enabled !== false,
    ...(options.offline && OFFLINE),
  });
}

/** Runs a change, then refreshes everything of that conference. */
function useOrganizerMutation<Input, Result = unknown>(
  conferenceId: string,
  run: (input: Input, scope: { organizationId?: string }) => Promise<Result>,
) {
  const { organizationId, key } = useScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => run(input, { organizationId }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key('conference', conferenceId) }),
        queryClient.invalidateQueries({ queryKey: key('conferences') }),
      ]),
  });
}

/* Conferences */

export const useConferences = () =>
  useOrganizerQuery<Conference[]>(['conferences'], 'conferences', { offline: true });

export function useConference(conferenceId: string) {
  const list = useConferences();
  return { ...list, data: list.data?.find(({ id }) => id === conferenceId) };
}

/** Saved on the device, so that staff can open the scanner without a connection. */
export function usePermissions(conferenceId: string) {
  const query = useOrganizerQuery<string[]>(
    ['conference', conferenceId, 'permissions'],
    `conferences/${conferenceId}/my-permissions`,
    { offline: true },
  );
  return { query, can: (permission: Permission) => query.data?.includes(permission) ?? false };
}

export const useChangeStatus = (conferenceId: string) =>
  useOrganizerMutation(conferenceId, (status: ConferenceStatus, scope) =>
    status === 'OPEN'
      ? api.post(`conferences/${conferenceId}/publish`, scope)
      : api.patch(`conferences/${conferenceId}/status`, { ...scope, body: { status } }),
  );

export const useOverview = (conferenceId: string, enabled: boolean) =>
  useOrganizerQuery<ConferenceOverview>(
    ['conference', conferenceId, 'overview'],
    `conferences/${conferenceId}/reports/conference-overview`,
    { enabled },
  );

/* Registrants and payments */

export function useRegistrants(conferenceId: string, search: string, status?: RegistrationStatus) {
  const { organizationId, key } = useScope();
  return useInfiniteQuery({
    queryKey: key('conference', conferenceId, 'registrants', search, status),
    queryFn: ({ pageParam, signal }) => {
      const filters = `${search && `&search=${encodeURIComponent(search)}`}${status ? `&status=${status}` : ''}`;
      return api.get<Page<Registrant>>(
        `conferences/${conferenceId}/registrations?page=${pageParam}${filters}`,
        { organizationId, signal },
      );
    },
    initialPageParam: 1,
    getNextPageParam: nextPage,
    placeholderData: keepPreviousData,
  });
}

export const useOrders = (conferenceId: string, enabled = true) =>
  useOrganizerQuery<OrganizerOrder[]>(
    ['conference', conferenceId, 'orders'],
    `conferences/${conferenceId}/orders`,
    { enabled },
  );

export type PaymentAction = { type: 'approve' } | { type: 'reject'; reason?: string } | { type: 'refund' };

export const usePaymentAction = (conferenceId: string, orderId: string) =>
  useOrganizerMutation(conferenceId, (action: PaymentAction, scope) => {
    switch (action.type) {
      case 'approve':
        return api.post(`orders/${orderId}/approve-payment`, scope);
      case 'reject':
        return api.post(`orders/${orderId}/reject-payment`, { ...scope, body: { reason: action.reason } });
      case 'refund':
        return api.post(`orders/${orderId}/refund`, scope);
    }
  });

/* Abstracts and reviews */

export const useConferenceAbstracts = (conferenceId: string, enabled = true) =>
  useOrganizerQuery<Abstract[]>(
    ['conference', conferenceId, 'abstracts'],
    `conferences/${conferenceId}/abstracts`,
    { enabled },
  );

export const useConferenceAbstract = (conferenceId: string, abstractId: string) =>
  useOrganizerQuery<Abstract & AbstractContent>(
    ['conference', conferenceId, 'abstracts', abstractId],
    `conferences/${conferenceId}/abstracts/${abstractId}`,
  );

export const useAbstractReviews = (conferenceId: string, abstractId: string) =>
  useOrganizerQuery<AbstractAssignment[]>(
    ['conference', conferenceId, 'abstracts', abstractId, 'reviews'],
    `conferences/${conferenceId}/abstracts/${abstractId}/reviews`,
  );

export const useDecide = (conferenceId: string, abstractId: string) =>
  useOrganizerMutation(
    conferenceId,
    ({ decision, reason }: { decision: Decision; reason?: string }, scope) =>
      decision === 'REVISION_REQUIRED'
        ? api.post(`abstracts/${abstractId}/request-revision`, { ...scope, body: { reason } })
        : api.post(`abstracts/${abstractId}/decision`, { ...scope, body: { decision, reason } }),
  );

/** Who reviews for this event. */
export const useReviewers = (conferenceId: string) =>
  useOrganizerQuery<Reviewer[]>(
    ['conference', conferenceId, 'reviewers'],
    `conferences/${conferenceId}/reviewers`,
  );

export const useConflictCheck = (conferenceId: string, abstractId: string, reviewerId?: string) =>
  useOrganizerQuery<{ hasConflict: boolean; reasons: string[] }>(
    ['conference', conferenceId, 'conflict', abstractId, reviewerId],
    `conferences/${conferenceId}/reviewers/${reviewerId}/conflict-check?abstractId=${abstractId}`,
    { enabled: reviewerId !== undefined },
  );

export const useAssignReviewer = (conferenceId: string, abstractId: string) =>
  useOrganizerMutation(conferenceId, (body: { reviewerId: string; dueDate?: string }, scope) =>
    api.post(`conferences/${conferenceId}/review-assignments`, { ...scope, body: { abstractId, ...body } }),
  );

/* Programme and certificates */

export const useSessions = (conferenceId: string, enabled = true) =>
  useOrganizerQuery<ProgramSession[]>(
    ['conference', conferenceId, 'sessions'],
    `conferences/${conferenceId}/sessions`,
    { enabled },
  );

export const usePublishSession = (conferenceId: string) =>
  useOrganizerMutation(conferenceId, (sessionId: string, scope) =>
    api.post(`sessions/${sessionId}/publish`, scope),
  );

export const useConferenceCertificates = (conferenceId: string) =>
  useOrganizerQuery<ConferenceCertificate[]>(
    ['conference', conferenceId, 'certificates'],
    `conferences/${conferenceId}/certificates`,
  );

export const useGenerateCertificates = (conferenceId: string) =>
  useOrganizerMutation<void, ConferenceCertificate[]>(conferenceId, (_, scope) =>
    api.post(`conferences/${conferenceId}/certificates/generate`, scope),
  );

export const useIssueCertificate = (conferenceId: string) =>
  useOrganizerMutation(conferenceId, (certificateId: string, scope) =>
    api.post(`certificates/${certificateId}/issue`, scope),
  );

/* Check-in */

/** Gives up early: at the door it is better to save the scan and let the next person through. */
const CHECKIN_TIMEOUT_MS = 6_000;

export const sendCheckin = (organizationId: string, input: CheckinInput) =>
  api.post<CheckinResult>('checkins', { organizationId, body: input, timeoutMs: CHECKIN_TIMEOUT_MS });

export const useCheckins = (conferenceId: string) =>
  useOrganizerQuery<ListedCheckin[]>(
    ['conference', conferenceId, 'checkins'],
    `conferences/${conferenceId}/checkins`,
  );
