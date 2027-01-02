/** What the API sends. Dates are ISO strings; amounts are decimal strings. */

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* People and organizations */

export interface Me {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isSuperAdmin: boolean;
  isReviewer: boolean;
  isSpeaker: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
  brandColor: string | null;
}

export interface Invitation {
  id: string;
  invitedAt: string;
  organization: { id: string; name: string };
  roles: string[];
}

export interface AuthSession {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

/* Events */

export interface PublicOrganization {
  name: string;
  slug: string;
  website: string | null;
  brandColor: string | null;
  hasLogo: boolean;
}

export interface EventSummary {
  name: string;
  slug: string;
  startDate: string;
  endDate: string;
  timezone: string;
  city: string | null;
  country: string | null;
}

export interface DirectoryEvent extends EventSummary {
  id: string;
  venueName: string | null;
  organization: PublicOrganization;
  registrationOpen: boolean;
  abstractsOpen: boolean;
}

export interface EventPage {
  organization: PublicOrganization;
  event: EventSummary & {
    id: string;
    description: string | null;
    venueName: string | null;
    venueAddress: string | null;
    website: string | null;
    contactEmail: string | null;
  };
  abstracts: { isOpen: boolean; closesAt: string | null };
  registration: {
    isOpen: boolean;
    closesAt: string | null;
    categories: { name: string; description: string | null; price: string; currency: string }[];
  };
}

export interface ProgramSession {
  id: string;
  title: string;
  description: string | null;
  room: string | null;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: string | null;
  status: 'DRAFT' | 'PUBLISHED';
}

export type SpeakerRole = 'SPEAKER' | 'CHAIR' | 'CO_CHAIR' | 'KEYNOTE';

export interface SessionSpeaker {
  speakerId: string;
  role: SpeakerRole;
  speaker: { id: string; name: string; designation: string | null; institution: string | null };
}

export interface Presentation {
  id: string;
  title: string | null;
  speakerName: string | null;
  startTime: string;
  endTime: string;
  abstract?: { title: string } | null;
  speaker?: { name: string } | null;
}

export interface ProgramSessionDetail extends ProgramSession {
  conference: { timezone: string };
  speakers: SessionSpeaker[];
  presentations: Presentation[];
}

export interface PublicSponsor {
  id: string;
  name: string;
  tier: 'PLATINUM' | 'GOLD' | 'SILVER' | 'BRONZE';
  website: string | null;
}

/* Registrations and payments */

export type RegistrationStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED' | 'CHECKED_IN';
export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'PARTIALLY_REFUNDED' | 'REFUNDED';
export type PaymentStatus = 'INITIATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

export interface RegistrationCategory {
  id: string;
  name: string;
  description: string | null;
  types: {
    id: string;
    name: string;
    price: string;
    currency: string;
    startDate: string;
    endDate: string;
  }[];
}

export interface Registration {
  id: string;
  conferenceId: string;
  registrationNumber: string;
  status: RegistrationStatus;
  totalAmount: string;
  currency: string;
  registeredAt: string;
}

interface TypeName {
  registrationType: { name: string; category: { name: string } };
}

export interface MyConference extends EventSummary {
  id: string;
  venueName: string | null;
  organization: { name: string; slug: string; brandColor: string | null };
}

export interface MyRegistration extends Registration, TypeName {
  conference: MyConference;
}

/** Everything one person does at one event. `null` means: not that. */
export interface MyEvent {
  conference: MyConference;
  registrations: { id: string; registrationNumber: string; status: RegistrationStatus; category: string }[];
  abstracts: { total: number; needRevision: number } | null;
  reviews: { total: number; open: number } | null;
  talks: { sessions: number } | null;
  team: { organizationId: string; roles: string[]; canCheckIn: boolean } | null;
}

export interface SpeakerProfile {
  name: string;
  designation: string | null;
  institution: string | null;
  country: string | null;
  bio: string | null;
}

/** A speaker's profile and published sessions at one event. */
export interface MyTalks extends SpeakerProfile {
  id: string;
  conference: MyConference;
  sessions: {
    id: string;
    title: string;
    room: string | null;
    startTime: string;
    endTime: string;
    roles: SpeakerRole[];
    talks: { id: string; title: string | null; startTime: string; endTime: string }[];
  }[];
}

export interface Registrant extends Registration, TypeName {
  user: { id: string; firstName: string; lastName: string; email: string };
}

export interface Payment {
  id: string;
  provider: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
  reference: string | null;
  proofFileId: string | null;
  rejectionReason: string | null;
  paidAt: string | null;
}

export interface Order {
  id: string;
  registrationId: string;
  orderNumber: string;
  total: string;
  currency: string;
  status: OrderStatus;
  payments?: Payment[];
}

export interface OrganizerOrder extends Order {
  payments: Payment[];
  registration: { registrationNumber: string; user: { firstName: string; lastName: string } };
}

export interface RegistrationOrder {
  order: Order & { payments: Payment[] };
  paymentMode: 'GATEWAY' | 'MANUAL';
  manualPaymentInstructions?: string;
}

export interface CreatedOrder {
  order: { id: string };
  /** Only when the event takes payments online. */
  checkoutUrl?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  total: string;
  documentFileId: string | null;
  issuedAt: string;
}

/* Certificates */

export type CertificateType =
  'PARTICIPATION' | 'PRESENTATION' | 'SPEAKER' | 'REVIEWER' | 'CHAIR' | 'WORKSHOP';
export type CertificateStatus = 'ELIGIBLE' | 'GENERATED' | 'ISSUED' | 'REVOKED';

export interface Certificate {
  id: string;
  conferenceId: string;
  certificateType: CertificateType;
  certificateNumber: string;
  fileId: string | null;
  issuedAt: string | null;
  status: CertificateStatus;
}

export interface MyCertificate extends Certificate {
  conference: { name: string };
}

export interface ConferenceCertificate extends Certificate {
  registration: {
    registrationNumber: string;
    user?: { firstName: string | null; lastName: string | null; email: string };
  };
}

export const CONTENT_RATINGS = ['Excellent', 'Good', 'Average', 'Needs improvement'] as const;

export interface FeedbackInput {
  rating: number;
  contentRating: (typeof CONTENT_RATINGS)[number];
  comments?: string;
}

/* Abstracts */

export const SUBMISSION_TYPES = ['ORAL', 'POSTER', 'E_POSTER', 'WORKSHOP', 'SYMPOSIUM'] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

export type AbstractStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'SCREENING'
  | 'UNDER_REVIEW'
  | 'REVISION_REQUIRED'
  | 'RESUBMITTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WAITLISTED'
  | 'SCHEDULED'
  | 'PRESENTED'
  | 'WITHDRAWN';

export interface Abstract {
  id: string;
  conferenceId: string;
  trackId: string | null;
  submissionNumber: string | null;
  title: string;
  submissionType: SubmissionType;
  presentationPreference: string | null;
  status: AbstractStatus;
  submittedAt: string | null;
  updatedAt: string;
}

export interface MyAbstract extends Abstract {
  conference: { name: string };
}

export interface AuthorInput {
  firstName: string;
  lastName: string;
  email?: string;
  institution?: string;
  isCorresponding?: boolean;
  isPresenting?: boolean;
}

/** The author's own copy, with everything needed to carry on editing. */
export interface MyAbstractDetail extends Abstract {
  formData: Record<string, unknown> | null;
  authors: {
    isCorresponding: boolean;
    isPresenting: boolean;
    author: { firstName: string; lastName: string; email: string | null; institution: string | null };
  }[];
}

export type FormFieldType =
  | 'TEXT'
  | 'LONG_TEXT'
  | 'RICH_TEXT'
  | 'NUMBER'
  | 'DATE'
  | 'SELECT'
  | 'MULTI_SELECT'
  | 'RADIO'
  | 'CHECKBOX'
  | 'FILE'
  | 'URL'
  | 'AUTHOR_BLOCK';

export interface FormField {
  id: string;
  fieldKey: string;
  label: string;
  fieldType: FormFieldType;
  isRequired: boolean;
  optionsJson: string[] | null;
  sortOrder: number;
}

export interface Track {
  id: string;
  name: string;
}

/** An abstract as its judges read it. */
export interface AbstractContent {
  track: Track | null;
  fields: {
    key: string;
    label: string;
    type: FormFieldType;
    /** null for a FILE, which is downloaded by its key. */
    value: string | number | boolean | string[] | null;
  }[];
  /** Left out when the reader may not know who wrote it. */
  authors?: {
    id: string;
    firstName: string;
    lastName: string;
    institution: string | null;
    isCorresponding: boolean;
    isPresenting: boolean;
  }[];
}

/* Reviews */

export type AssignmentStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DECLINED' | 'OVERDUE' | 'CANCELLED';
export const RECOMMENDATIONS = ['ACCEPT', 'MINOR_REVISION', 'MAJOR_REVISION', 'REJECT'] as const;
export type Recommendation = (typeof RECOMMENDATIONS)[number];

export interface ReviewInput {
  overallScore: number;
  originalityScore: number;
  methodologyScore: number;
  significanceScore: number;
  presentationScore: number;
  commentsToAuthor?: string;
  privateComments?: string;
  recommendation: Recommendation;
}

export interface Review extends Omit<ReviewInput, 'commentsToAuthor' | 'privateComments'> {
  commentsToAuthor: string | null;
  privateComments: string | null;
  submittedAt: string;
}

export interface MyAssignment {
  id: string;
  status: AssignmentStatus;
  dueDate: string | null;
  assignedAt: string;
  conferenceName: string;
  abstract: { id: string; title: string; submissionType: SubmissionType; status: AbstractStatus };
  review: Review | null;
}

export interface Reviewer {
  id: string;
  status: string;
  user: { firstName: string | null; lastName: string | null; email: string };
  profile: { institution: string | null; expertise: string[] } | null;
}

export interface AbstractAssignment {
  id: string;
  status: AssignmentStatus;
  reviewerId: string;
  reviewer: Reviewer;
  review: Review | null;
}

export const DECISIONS = ['ACCEPTED', 'REVISION_REQUIRED', 'WAITLISTED', 'REJECTED'] as const;
export type Decision = (typeof DECISIONS)[number];

/* Organizer */

export type ConferenceStatus =
  'DRAFT' | 'OPEN' | 'REVIEW' | 'REGISTRATION' | 'ONGOING' | 'COMPLETED' | 'ARCHIVED';

export interface Conference extends EventSummary {
  id: string;
  organizationId: string;
  shortName: string | null;
  venueName: string | null;
  status: ConferenceStatus;
}

export interface ConferenceOverview {
  totalAbstracts: number;
  totalRegistrations: number;
  /** One amount per currency. */
  revenue: { currency: string; amount: number }[];
  totalCheckins: number;
}

export const CHECKIN_TYPES = ['MAIN_EVENT', 'WORKSHOP', 'SESSION', 'BANQUET'] as const;
export type CheckinType = (typeof CHECKIN_TYPES)[number];

export interface Checkin {
  id: string;
  registrationId: string;
  checkinType: CheckinType;
  checkedInAt: string;
}

export interface ListedCheckin extends Checkin {
  registration: { registrationNumber: string };
}

export interface CheckinInput {
  conferenceId: string;
  checkinType: CheckinType;
  deviceId: string;
  sessionId?: string;
  qrCode?: string;
  registrationNumber?: string;
  email?: string;
}

export interface CheckinResult {
  checkin: Checkin;
  /** They were already checked in, so nothing new was recorded. */
  reused: boolean;
  attendee: { name: string; registrationNumber: string; category: string };
}
