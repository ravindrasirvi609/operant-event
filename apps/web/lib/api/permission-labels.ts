import { PERMISSIONS, type PermissionKey } from './permissions';

export type PermissionModule = PermissionKey extends `${infer Module}.${string}` ? Module : never;

/** What a role may do, in the words of the interface. */
export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  [PERMISSIONS.ORGANIZATION_UPDATE]: 'Change organization settings',
  [PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS]: 'Invite and manage members',
  [PERMISSIONS.ORGANIZATION_MANAGE_ROLES]: 'Create roles',
  [PERMISSIONS.CONFERENCE_CREATE]: 'Create conferences',
  [PERMISSIONS.CONFERENCE_READ]: 'See conferences',
  [PERMISSIONS.CONFERENCE_UPDATE]: 'Change conference settings',
  [PERMISSIONS.ABSTRACT_READ]: 'See abstracts',
  [PERMISSIONS.ABSTRACT_OVERRIDE_DEADLINE]: 'Submit abstracts after the deadline',
  [PERMISSIONS.REVIEWER_MANAGE]: 'Manage reviewers',
  [PERMISSIONS.REVIEW_ASSIGNMENT_MANAGE]: 'Assign reviews',
  [PERMISSIONS.DECISION_RECORD]: 'Record decisions',
  [PERMISSIONS.REGISTRATION_READ]: 'See registrations',
  [PERMISSIONS.REGISTRATION_MANAGE]: 'Manage registrations',
  [PERMISSIONS.PAYMENT_MANAGE]: 'Manage payments',
  [PERMISSIONS.PAYMENT_REFUND]: 'Refund payments',
  [PERMISSIONS.PROGRAM_MANAGE]: 'Manage sessions and speakers',
  [PERMISSIONS.CHECKIN_MANAGE]: 'Check in attendees',
  [PERMISSIONS.CERTIFICATE_MANAGE]: 'Issue certificates',
  [PERMISSIONS.SPONSOR_MANAGE]: 'Manage sponsors',
  [PERMISSIONS.EXHIBITOR_MANAGE]: 'Manage exhibitors',
  [PERMISSIONS.EMAIL_TEMPLATE_MANAGE]: 'Change email templates',
  [PERMISSIONS.REPORT_VIEW]: 'See reports',
  [PERMISSIONS.EXPORT_MANAGE]: 'Export data',
  [PERMISSIONS.IMPORT_MANAGE]: 'Import data',
  [PERMISSIONS.AUDIT_VIEW]: 'See the audit log',
};

export const PERMISSION_MODULE_LABELS: Record<PermissionModule, string> = {
  organization: 'Organization',
  conference: 'Conferences',
  abstract: 'Abstracts',
  reviewer: 'Reviewers',
  review_assignment: 'Review assignments',
  decision: 'Decisions',
  registration: 'Registrations',
  payment: 'Payments',
  program: 'Programme',
  checkin: 'Check-ins',
  certificate: 'Certificates',
  sponsor: 'Sponsors',
  exhibitor: 'Exhibitors',
  email_template: 'Email templates',
  report: 'Reports',
  export: 'Exports',
  import: 'Imports',
  audit: 'Audit log',
};
