import type { FormFieldType } from '@/lib/conferences/form-field-types';

export const ABSTRACT_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'SCREENING',
  'UNDER_REVIEW',
  'REVISION_REQUIRED',
  'RESUBMITTED',
  'ACCEPTED',
  'REJECTED',
  'WAITLISTED',
  'SCHEDULED',
  'PRESENTED',
  'WITHDRAWN',
] as const;
export type AbstractStatus = (typeof ABSTRACT_STATUSES)[number];

export const SUBMISSION_TYPES = ['ORAL', 'POSTER', 'E_POSTER', 'WORKSHOP', 'SYMPOSIUM'] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

/** Assigning reviewers does not change an abstract's status, so these cover everything still undecided. */
export const AWAITING_DECISION_STATUSES: readonly AbstractStatus[] = [
  'SUBMITTED',
  'SCREENING',
  'UNDER_REVIEW',
  'RESUBMITTED',
];

/** Mirrors apps/api/src/abstracts/abstracts.service.ts's EDITABLE_STATUSES/WITHDRAWABLE_STATUSES exactly. */
export const EDITABLE_STATUSES: readonly AbstractStatus[] = ['DRAFT', 'REVISION_REQUIRED'];
export const WITHDRAWABLE_STATUSES: readonly AbstractStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'SCREENING',
  'UNDER_REVIEW',
  'REVISION_REQUIRED',
];

export interface Abstract {
  id: string;
  conferenceId: string;
  trackId: string | null;
  submissionNumber: string | null;
  title: string;
  submissionType: SubmissionType;
  presentationPreference: string | null;
  status: AbstractStatus;
  submittedBy: string;
  currentVersionId: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AbstractVersion {
  id: string;
  abstractId: string;
  versionNumber: number;
  formData: Record<string, unknown>;
  submittedAt: string;
  submittedBy: string;
}

export const OPTIONAL_AUTHOR_TEXTS = [
  'email',
  'mobile',
  'designation',
  'institution',
  'department',
  'city',
  'country',
] as const;
type OptionalAuthorText = (typeof OPTIONAL_AUTHOR_TEXTS)[number];

export interface AuthorInput extends Partial<Record<OptionalAuthorText, string>> {
  firstName: string;
  lastName: string;
  isCorresponding?: boolean;
  isPresenting?: boolean;
}

/** The author's own abstract with everything saved so far. */
export interface MyAbstractDetail extends Abstract {
  formData: Record<string, unknown> | null;
  authors: {
    isCorresponding: boolean;
    isPresenting: boolean;
    author: { firstName: string; lastName: string } & Record<OptionalAuthorText, string | null>;
  }[];
}

export interface AbstractContentField {
  key: string;
  label: string;
  type: FormFieldType;
  /** `null` for a FILE, which is downloaded by its key. */
  value: string | number | boolean | string[] | null;
}

export interface AbstractContentData {
  track: { id: string; name: string } | null;
  fields: AbstractContentField[];
  /** Left out unless the viewer may know who wrote it. */
  authors?: {
    id: string;
    firstName: string;
    lastName: string;
    institution: string | null;
    isCorresponding: boolean;
    isPresenting: boolean;
  }[];
}
