import type {
  AbstractStatus,
  AssignmentStatus,
  CertificateStatus,
  CertificateType,
  CheckinType,
  ConferenceStatus,
  Decision,
  OrderStatus,
  Recommendation,
  RegistrationStatus,
  SpeakerRole,
  SubmissionType,
} from '@/api/types';

/** The same words and colours as the website. */
export interface Tone {
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}

const t = (label: string, tone: Tone['tone']): Tone => ({ label, tone });

export const REGISTRATION_STATUS: Record<RegistrationStatus, Tone> = {
  PENDING: t('Pending payment', 'warning'),
  CONFIRMED: t('Confirmed', 'info'),
  CANCELLED: t('Cancelled', 'danger'),
  REFUNDED: t('Refunded', 'neutral'),
  CHECKED_IN: t('Checked in', 'success'),
};

export const ORDER_STATUS: Record<OrderStatus, Tone> = {
  PENDING: t('Pending', 'warning'),
  PAID: t('Paid', 'success'),
  FAILED: t('Failed', 'danger'),
  CANCELLED: t('Cancelled', 'neutral'),
  PARTIALLY_REFUNDED: t('Partially refunded', 'info'),
  REFUNDED: t('Refunded', 'neutral'),
};

export const ABSTRACT_STATUS: Record<AbstractStatus, Tone> = {
  DRAFT: t('Draft', 'neutral'),
  SUBMITTED: t('Submitted', 'info'),
  SCREENING: t('Screening', 'info'),
  UNDER_REVIEW: t('Under review', 'info'),
  REVISION_REQUIRED: t('Revision required', 'warning'),
  RESUBMITTED: t('Resubmitted', 'info'),
  ACCEPTED: t('Accepted', 'success'),
  REJECTED: t('Rejected', 'danger'),
  WAITLISTED: t('Waitlisted', 'warning'),
  SCHEDULED: t('Scheduled', 'success'),
  PRESENTED: t('Presented', 'success'),
  WITHDRAWN: t('Withdrawn', 'neutral'),
};

export const ASSIGNMENT_STATUS: Record<AssignmentStatus, Tone> = {
  PENDING: t('To review', 'warning'),
  IN_PROGRESS: t('In progress', 'info'),
  COMPLETED: t('Reviewed', 'success'),
  DECLINED: t('Declined', 'neutral'),
  OVERDUE: t('Overdue', 'danger'),
  CANCELLED: t('Cancelled', 'neutral'),
};

export const CONFERENCE_STATUS: Record<ConferenceStatus, Tone> = {
  DRAFT: t('Draft', 'warning'),
  OPEN: t('Open for submissions', 'info'),
  REVIEW: t('Under review', 'info'),
  REGISTRATION: t('Registration open', 'info'),
  ONGOING: t('Ongoing', 'success'),
  COMPLETED: t('Completed', 'neutral'),
  ARCHIVED: t('Archived', 'neutral'),
};

export const CERTIFICATE_STATUS: Record<CertificateStatus, Tone> = {
  ELIGIBLE: t('Not issued yet', 'neutral'),
  GENERATED: t('Not issued yet', 'neutral'),
  ISSUED: t('Issued', 'success'),
  REVOKED: t('Revoked', 'danger'),
};

export const CERTIFICATE_TYPE: Record<CertificateType, string> = {
  PARTICIPATION: 'Certificate of participation',
  PRESENTATION: 'Certificate of presentation',
  SPEAKER: 'Speaker certificate',
  REVIEWER: 'Reviewer certificate',
  CHAIR: 'Chair certificate',
  WORKSHOP: 'Workshop certificate',
};

export const SUBMISSION_TYPE: Record<SubmissionType, string> = {
  ORAL: 'Oral',
  POSTER: 'Poster',
  E_POSTER: 'E-poster',
  WORKSHOP: 'Workshop',
  SYMPOSIUM: 'Symposium',
};

export const SPEAKER_ROLE: Record<SpeakerRole, string> = {
  SPEAKER: 'Speaker',
  CHAIR: 'Chair',
  CO_CHAIR: 'Co-chair',
  KEYNOTE: 'Keynote',
};

export const RECOMMENDATION: Record<Recommendation, string> = {
  ACCEPT: 'Accept',
  MINOR_REVISION: 'Accept after small changes',
  MAJOR_REVISION: 'Needs large changes',
  REJECT: 'Reject',
};

export const DECISION: Record<Decision, string> = {
  ACCEPTED: 'Accept',
  REVISION_REQUIRED: 'Ask for a revision',
  WAITLISTED: 'Waitlist',
  REJECTED: 'Reject',
};

export const CHECKIN_TYPE: Record<CheckinType, string> = {
  MAIN_EVENT: 'Main event',
  WORKSHOP: 'Workshop',
  SESSION: 'Session',
  BANQUET: 'Banquet',
};

export const optionsOf = <Value extends string>(labels: Record<Value, string>, values: readonly Value[]) =>
  values.map((value) => ({ value, label: labels[value] }));
