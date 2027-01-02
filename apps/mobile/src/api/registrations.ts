import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '.';
import { ApiError } from './errors';
import { OFFLINE } from './query-client';
import type {
  Certificate,
  CreatedOrder,
  FeedbackInput,
  Invoice,
  MyCertificate,
  MyRegistration,
  Order,
  Registration,
  RegistrationCategory,
  RegistrationOrder,
} from './types';

const MINE = ['registrations', 'mine'];

export const useMyRegistrations = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: MINE,
    queryFn: () => api.get<MyRegistration[]>('registrations/mine'),
    ...OFFLINE,
  });

/** One registration with its event, and the code to scan at the door. */
export function useTicket(registrationId: string) {
  const queryClient = useQueryClient();
  const list = useMyRegistrations();
  const detail = useQuery({
    queryKey: ['registrations', registrationId],
    queryFn: async () => {
      const ticket = await api.get<Registration & { qrCode: string | null }>(
        `registrations/${registrationId}`,
      );
      // The home screen shows the same status, so it must not wait for its own turn.
      queryClient.setQueryData<MyRegistration[]>(MINE, (all) =>
        all?.map((one) => (one.id === ticket.id ? { ...one, status: ticket.status } : one)),
      );
      return ticket;
    },
    ...OFFLINE,
  });
  return { list, detail, registration: list.data?.find(({ id }) => id === registrationId) };
}

export const useRegistrationOptions = (conferenceId: string) =>
  useQuery({
    queryKey: ['registration-options', conferenceId],
    queryFn: () => api.get<RegistrationCategory[]>(`conferences/${conferenceId}/registration-options`),
  });

export function useRegister(conferenceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) =>
      api.post<Registration>(`conferences/${conferenceId}/registrations`, { body: { categoryId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MINE }),
  });
}

const orderKey = (registrationId: string) => ['registration-order', registrationId];

export const useRegistrationOrder = (registrationId: string) =>
  useQuery({
    queryKey: orderKey(registrationId),
    queryFn: () => api.get<RegistrationOrder | null>(`registrations/${registrationId}/orders`),
  });

/** Starts the payment. An order that exists already is as good as a new one. */
export function useStartPayment(registrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        return await api.post<CreatedOrder>(`registrations/${registrationId}/orders`, { body: {} });
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          return null;
        }
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKey(registrationId) }),
  });
}

export function useReportPayment(registrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, ...body }: { orderId: string; reference?: string; proofFileId?: string }) =>
      api.post(`orders/${orderId}/payment-proof`, { body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKey(registrationId) }),
  });
}

/** After a payment the order, the registration and its ticket can all have changed. */
export function useRefreshRegistration(registrationId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [orderKey(registrationId), ['registrations']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export const useOrder = (orderId: string) =>
  useQuery({ queryKey: ['orders', orderId], queryFn: () => api.get<Order>(`orders/${orderId}`) });

export const useInvoice = (orderId: string | undefined) =>
  useQuery({
    queryKey: ['orders', orderId, 'invoice'],
    queryFn: () => api.get<Invoice | null>(`orders/${orderId}/invoice`),
    enabled: orderId !== undefined,
  });

export const useMyCertificates = () =>
  useQuery({
    queryKey: ['certificates', 'mine'],
    queryFn: () => api.get<MyCertificate[]>('certificates/mine'),
  });

export const useFeedback = (conferenceId: string | undefined) =>
  useQuery({
    queryKey: ['feedback', conferenceId],
    queryFn: () => api.get<FeedbackInput | null>(`conferences/${conferenceId}/feedback/mine`),
    enabled: conferenceId !== undefined,
  });

export function useSendFeedback(conferenceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: FeedbackInput) => api.post(`conferences/${conferenceId}/feedback`, { body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feedback', conferenceId] }),
  });
}

export const canDownload = ({ status, fileId }: Certificate) => status === 'ISSUED' && fileId !== null;
