import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '.';
import { OFFLINE } from './query-client';
import type { AuthSession, Invitation, Me, Notification, Organization } from './types';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api.get<Me>('auth/me'), ...OFFLINE });

export const useOrganizations = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ['organizations'],
    queryFn: () => api.get<Organization[]>('organizations/me'),
    select: (organizations) => organizations.filter(({ status }) => status === 'ACTIVE'),
    ...OFFLINE,
  });

export const useInvitations = () =>
  useQuery({ queryKey: ['invitations'], queryFn: () => api.get<Invitation[]>('organizations/invitations') });

export function useAnswerInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: 'accept' | 'decline' }) =>
      api.post(`organizations/invitations/${id}/${answer}`),
    onSuccess: () =>
      Promise.all(
        [['invitations'], ['organizations'], ['me']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export const useAuthSessions = () =>
  useQuery({ queryKey: ['auth-sessions'], queryFn: () => api.get<AuthSession[]>('auth/sessions') });

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`auth/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth-sessions'] }),
  });
}

/** Closes the account. It is deleted at `deletesAt`, unless they log in and keep it. */
export const useDeleteAccount = () =>
  useMutation({
    mutationFn: (password: string) =>
      api.post<{ deletesAt: string }>('auth/account-deletion', { body: { password } }),
  });

export const requestPasswordReset = (email: string) =>
  api.post('auth/password-reset/request', { body: { email } });

export const useNotifications = () =>
  useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<Notification[]>('notifications/my'),
    refetchInterval: 60_000,
  });

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.patch(`notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useClearNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.patch('notifications/my/clear'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
