/** The permissions this app asks about; mirrors apps/api/src/common/permissions/permissions.catalogue.ts. */
export const PERMISSIONS = {
  CONFERENCE_READ: 'conference.read',
  CONFERENCE_UPDATE: 'conference.update',
  ABSTRACT_READ: 'abstract.read',
  REVIEWER_MANAGE: 'reviewer.manage',
  REVIEW_ASSIGNMENT_MANAGE: 'review_assignment.manage',
  DECISION_RECORD: 'decision.record',
  REGISTRATION_READ: 'registration.read',
  PAYMENT_MANAGE: 'payment.manage',
  PAYMENT_REFUND: 'payment.refund',
  PROGRAM_MANAGE: 'program.manage',
  CHECKIN_MANAGE: 'checkin.manage',
  CERTIFICATE_MANAGE: 'certificate.manage',
  REPORT_VIEW: 'report.view',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
