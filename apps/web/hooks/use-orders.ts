
'use client';

import {
  useMutation,
  useQuery,
  type UseQueryOptions,
  useQueryClient,
} from '@tanstack/react-query';

import { apiGet, apiPost } from '@/lib/api/client';
import type {
  CreateOrderResult,
  Order,
} from '@/lib/registrations/types';

/** The order of one registration, with its payments. */
export interface ExistingRegistrationOrder {
  order: Order;
  paymentMode: 'GATEWAY' | 'MANUAL';
  manualPaymentInstructions?: string;
}

/** Returns null when the registration has no order yet. */
export function useRegistrationOrder(registrationId: string) {
  return useQuery({
    queryKey: ['registrations', registrationId, 'order'],
    queryFn: () =>
      apiGet<ExistingRegistrationOrder | null>(
        `registrations/${registrationId}/orders`,
      ),
    enabled: Boolean(registrationId),
    retry: 1,
  });
}


/**
 * Start paying for a registration: creates its order, and for online payment a
 * payment page. Asking again for an unpaid online order gives a new payment page.
 */
export function useCreateOrder(registrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider?: string) =>
      apiPost<CreateOrderResult>(
        `registrations/${registrationId}/orders`,
        provider ? { provider } : undefined,
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['registrations', registrationId] }),
  });
}

/**
 * Fetch an order owned by the authenticated user.
 */
export function useOrder(
  orderId: string,
  options?: Partial<UseQueryOptions<Order>>,
) {
  return useQuery({
    queryKey: ['orders', orderId],
    queryFn: () => apiGet<Order>(`orders/${orderId}`),
    enabled: Boolean(orderId),
    ...options,
  });
}

/**
 * Fetch conference orders for an organizer.
 */
export function useConferenceOrders(
  conferenceId: string,
  status?: string,
) {
  return useQuery({
    queryKey: ['conferences', conferenceId, 'orders', status ?? 'all'],
    queryFn: () =>
      apiGet<Order[]>(
        `conferences/${conferenceId}/orders${
          status ? `?status=${status}` : ''
        }`,
      ),
    enabled: Boolean(conferenceId),
  });
}
