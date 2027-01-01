import { AWAITING_DECISION_STATUSES } from '@/lib/abstracts/types';
import type { ConferenceStatus } from '@/lib/conferences/types';
import { pendingClaim } from '@/lib/registrations/payments';
import type { Order } from '@/lib/registrations/types';

export interface AttentionItem {
  title: string;
  description: string;
  href: string;
}

interface AttentionInput {
  conferenceId: string;
  status: ConferenceStatus;
  canPublish: boolean;
  /** Left undefined while loading, or when the member may not see them. */
  paymentsToVerify?: number;
  abstractsByStatus?: Partial<Record<string, number>>;
  overdueReviews?: number;
}

const count = (amount: number, one: string, many: string) => `${amount.toLocaleString('en-IN')} ${amount === 1 ? one : many}`;

/** What an organizer should deal with next, most pressing first. */
export function attentionItems(input: AttentionInput): AttentionItem[] {
  const page = (path: string) => `/conferences/${input.conferenceId}${path}`;
  const undecided = AWAITING_DECISION_STATUSES.reduce((sum, status) => sum + (input.abstractsByStatus?.[status] ?? 0), 0);
  const items: AttentionItem[] = [];

  if (input.status === 'DRAFT' && input.canPublish) {
    items.push({
      title: 'Publish the conference',
      description: 'Participants cannot see it yet. Check the settings, then publish.',
      href: page('/settings'),
    });
  }
  if (input.paymentsToVerify) {
    items.push({
      title: count(input.paymentsToVerify, 'payment to verify', 'payments to verify'),
      description: 'Registrants say they have paid and are waiting for confirmation.',
      href: page('/payments'),
    });
  }
  if (input.overdueReviews) {
    items.push({
      title: count(input.overdueReviews, 'overdue review', 'overdue reviews'),
      description: 'Past their due date and not handed in yet.',
      href: page('/review-assignments'),
    });
  }
  if (undecided) {
    items.push({
      title: count(undecided, 'abstract awaiting a decision', 'abstracts awaiting a decision'),
      description: 'Submitted and not yet accepted, rejected or sent back.',
      href: page('/abstracts?status=awaiting'),
    });
  }
  return items;
}

export const countPaymentsToVerify = (orders: Order[]) => orders.filter(pendingClaim).length;
