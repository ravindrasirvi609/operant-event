export const SESSION_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SPEAKER_ROLES = ['SPEAKER', 'CHAIR', 'CO_CHAIR', 'KEYNOTE'] as const;
export type SpeakerRole = (typeof SPEAKER_ROLES)[number];

export const SPEAKER_ROLE_LABELS: Record<SpeakerRole, string> = {
  SPEAKER: 'Speaker',
  CHAIR: 'Chair',
  CO_CHAIR: 'Co-chair',
  KEYNOTE: 'Keynote',
};

export const SESSION_TYPE_LABELS: Record<string, string> = {
  STANDARD: 'Standard session',
  ORAL: 'Oral presentations',
  POSTER: 'Poster presentations',
  KEYNOTE: 'Keynote',
  INVITED_TALK: 'Invited talk',
  BREAK: 'Break',
  LUNCH: 'Lunch',
  NETWORKING: 'Networking',
  SPECIAL_EVENT: 'Special event',
};

export interface Speaker {
  id: string;
  conferenceId: string;
  /** The speaker's account, once one exists with this address and it is confirmed. */
  userId: string | null;
  /** Only the organizer's own list has it. */
  email?: string | null;
  name: string;
  designation: string | null;
  institution: string | null;
  bio: string | null;
  photoFileId: string | null;
  country: string | null;
}

export interface SessionSpeaker {
  sessionId: string;
  speakerId: string;
  role: SpeakerRole;
  speaker: Speaker;
}

export interface PresentationAssignment {
  id: string;
  sessionId: string;
  abstractId: string | null;
  speakerId: string | null;
  title: string | null;
  speakerName: string | null;
  speakerAffiliation: string | null;
  presentationType: string | null;
  startTime: string;
  endTime: string;
  sortOrder: number;
  abstract?: {
    id?: string;
    title: string;
    submissionNumber: string | null;
  } | null;
  speaker?: Speaker | null;
}

/**
 * The organizer-facing `GET .../sessions` list returns bare rows (no
 * `speakers`/`presentations` include) — only the public `GET
 * .../program` route includes them. Both shapes are modeled here;
 * organizer pages fetch speakers/presentations separately per session
 * where needed.
 */
export interface ProgramSession {
  id: string;
  conferenceId: string;
  /** The zone to read and show this session's times in. */
  conference: { timezone: string };
  trackId: string | null;
  title: string;
  description: string | null;
  room: string | null;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: string | null;
  chairId: string | null;
  coChairId: string | null;
  status: SessionStatus;
}

/**
 * Full rows, no field stripping — returned by both the public
 * `GET conferences/:conferenceId/program` (PUBLISHED only) and the
 * organizer-only `GET sessions/:id` (any status), which share the same
 * `speakers`/`presentations` include on the backend.
 */
export interface PublicProgramSession extends ProgramSession {
  speakers: SessionSpeaker[];
  presentations: PresentationAssignment[];
}
