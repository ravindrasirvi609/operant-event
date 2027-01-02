import type { StatusTone } from '@/components/ui/status-badge';
import type { AbstractStatus, SubmissionType } from '@/lib/abstracts/types';

export const ABSTRACT_STATUS_LABELS: Record<AbstractStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  SCREENING: 'Screening',
  UNDER_REVIEW: 'Under review',
  REVISION_REQUIRED: 'Revision required',
  RESUBMITTED: 'Resubmitted',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  WAITLISTED: 'Waitlisted',
  SCHEDULED: 'Scheduled',
  PRESENTED: 'Presented',
  WITHDRAWN: 'Withdrawn',
};

export const ABSTRACT_STATUS_TONES: Record<AbstractStatus, StatusTone> = {
  DRAFT: 'neutral',
  SUBMITTED: 'info',
  SCREENING: 'info',
  UNDER_REVIEW: 'info',
  REVISION_REQUIRED: 'warning',
  RESUBMITTED: 'info',
  ACCEPTED: 'success',
  REJECTED: 'danger',
  WAITLISTED: 'warning',
  SCHEDULED: 'success',
  PRESENTED: 'success',
  WITHDRAWN: 'neutral',
};

export const SUBMISSION_TYPE_LABELS: Record<SubmissionType, string> = {
  ORAL: 'Oral',
  POSTER: 'Poster',
  E_POSTER: 'E-poster',
  WORKSHOP: 'Workshop',
  SYMPOSIUM: 'Symposium',
};

/** Preferences are free text, but usually hold one of the submission types. */
export const preferenceLabel = (preference: string) =>
  SUBMISSION_TYPE_LABELS[preference as SubmissionType] ?? preference;
