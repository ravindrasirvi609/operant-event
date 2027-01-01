import type { Abstract, AbstractStatus } from '@/api/types';

const WAITING: AbstractStatus[] = ['SUBMITTED', 'SCREENING', 'UNDER_REVIEW', 'RESUBMITTED'];

/** Handed in, and nobody has decided about it yet. */
export const isWaitingForDecision = ({ status }: Abstract) => WAITING.includes(status);

export const FILTERS = [
  { value: 'waiting', label: 'To decide' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'other', label: 'Other' },
  { value: 'all', label: 'All' },
] as const;
export type AbstractFilter = (typeof FILTERS)[number]['value'];

const ACCEPTED: AbstractStatus[] = ['ACCEPTED', 'SCHEDULED', 'PRESENTED'];

export function filterAbstracts<T extends Abstract>(
  abstracts: T[],
  filter: AbstractFilter,
  search: string,
): T[] {
  const wanted = search.trim().toLowerCase();
  return abstracts.filter((abstract) => {
    const isAccepted = ACCEPTED.includes(abstract.status);
    const isWaiting = isWaitingForDecision(abstract);
    return (
      (filter === 'all' ||
        (filter === 'waiting' && isWaiting) ||
        (filter === 'accepted' && isAccepted) ||
        (filter === 'other' && !isWaiting && !isAccepted)) &&
      `${abstract.title} ${abstract.submissionNumber ?? ''}`.toLowerCase().includes(wanted)
    );
  });
}
