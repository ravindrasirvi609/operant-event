import type { SpeakerRole } from '@/lib/program/types';
import type { RegistrationStatus } from '@/lib/registrations/types';

export interface EventSummary {
  id: string;
  name: string;
  slug: string;
  startDate: string;
  endDate: string;
  timezone: string;
  venueName: string | null;
  city: string | null;
  country: string | null;
  organization: { name: string; slug: string; brandColor: string | null };
}

/** Everything one person does at one event. `null` means: not that. */
export interface MyEvent {
  conference: EventSummary;
  registrations: { id: string; registrationNumber: string; status: RegistrationStatus; category: string }[];
  abstracts: { total: number; needRevision: number } | null;
  reviews: { total: number; open: number } | null;
  talks: { sessions: number } | null;
  team: { organizationId: string; roles: string[]; canCheckIn: boolean } | null;
}

export interface MySession {
  id: string;
  title: string;
  room: string | null;
  startTime: string;
  endTime: string;
  roles: SpeakerRole[];
  talks: { id: string; title: string | null; startTime: string; endTime: string }[];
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
  conference: EventSummary;
  sessions: MySession[];
}
