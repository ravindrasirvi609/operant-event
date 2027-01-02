export const CHECKIN_TYPES = ['MAIN_EVENT', 'WORKSHOP', 'SESSION', 'BANQUET'] as const;
export type CheckinType = (typeof CHECKIN_TYPES)[number];

export const CHECKIN_TYPE_LABEL: Record<CheckinType, string> = {
  MAIN_EVENT: 'Main event',
  WORKSHOP: 'Workshop',
  SESSION: 'Session',
  BANQUET: 'Banquet',
};

export interface Checkin {
  id: string;
  conferenceId: string;
  registrationId: string;
  checkinType: CheckinType;
  checkedInAt: string;
  deviceId: string | null;
}

interface RegistrationSummary {
  id: string;
  registrationNumber: string;
  user: { firstName: string; lastName: string };
}

export interface CheckinWithRegistration extends Checkin {
  registration: RegistrationSummary;
}

/** `POST checkins` response. */
export interface CheckinResult {
  checkin: Checkin;
  reused: boolean;
  attendee: { name: string; registrationNumber: string; category: string };
}

export interface Attendance {
  id: string;
  conferenceId: string;
  registrationId: string;
  sessionId: string | null;
  checkedInAt: string;
}

export interface AttendanceWithDetail extends Attendance {
  registration: RegistrationSummary;
  session: { id: string; title: string } | null;
}
