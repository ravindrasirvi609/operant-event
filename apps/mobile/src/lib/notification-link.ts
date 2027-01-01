import type { Href } from 'expo-router';
import type { Notification } from '@/api/types';

/** The screen a notification is about, if there is one. The website has the same list. */
export function notificationLink({ entityType, entityId }: Notification): Href | null {
  if (!entityId) {
    return null;
  }
  switch (entityType) {
    case 'abstract':
      return { pathname: '/my-abstracts/[abstractId]', params: { abstractId: entityId } };
    case 'reviewAssignment':
      return { pathname: '/my-reviews/[assignmentId]', params: { assignmentId: entityId } };
    case 'order':
      return { pathname: '/orders/[orderId]', params: { orderId: entityId } };
    case 'registrationPayment':
      return { pathname: '/registrations/[registrationId]/checkout', params: { registrationId: entityId } };
    case 'certificate':
      return { pathname: '/certificates/[certificateId]', params: { certificateId: entityId } };
    case 'conference':
      return { pathname: '/programme/[conferenceId]', params: { conferenceId: entityId } };
    default:
      return null;
  }
}
