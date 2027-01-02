import { PERMISSIONS, type PermissionKey } from '@/lib/api/permissions';

export const JOB_STATUSES = ['QUEUED', 'RUNNING', 'DONE', 'FAILED'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  QUEUED: 'Waiting to start',
  RUNNING: 'In progress',
  DONE: 'Done',
  FAILED: 'Failed',
};

export const EXPORT_TYPES = ['ABSTRACTS', 'REGISTRATIONS', 'PAYMENTS', 'AUDIT_LOG'] as const;
export type ExportType = (typeof EXPORT_TYPES)[number];

export const EXPORT_TYPE_LABELS: Record<ExportType, string> = {
  ABSTRACTS: 'Abstracts',
  REGISTRATIONS: 'Registrations',
  PAYMENTS: 'Payments',
  AUDIT_LOG: 'Audit log',
};

/** The API exports to a member only what they may also see. */
export const EXPORT_NEEDS: Record<ExportType, PermissionKey> = {
  ABSTRACTS: PERMISSIONS.ABSTRACT_READ,
  REGISTRATIONS: PERMISSIONS.REGISTRATION_READ,
  PAYMENTS: PERMISSIONS.PAYMENT_MANAGE,
  AUDIT_LOG: PERMISSIONS.AUDIT_VIEW,
};

export const IMPORT_TYPES = ['AUTHORS', 'REVIEWERS', 'REGISTRATIONS'] as const;
export type ImportType = (typeof IMPORT_TYPES)[number];

export const IMPORT_TYPE_LABELS: Record<ImportType, string> = {
  AUTHORS: 'Authors',
  REVIEWERS: 'Reviewers',
  REGISTRATIONS: 'Registrations',
};

export interface ExportJob {
  id: string;
  organizationId: string;
  conferenceId: string | null;
  requestedBy: string;
  type: ExportType;
  status: JobStatus;
  resultFileId: string | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ImportJob {
  id: string;
  organizationId: string;
  conferenceId: string | null;
  requestedBy: string;
  type: ImportType;
  status: JobStatus;
  sourceFileId: string;
  errorReportFileId: string | null;
  rowsProcessed: number;
  rowsFailed: number;
  createdAt: string;
  completedAt: string | null;
}
