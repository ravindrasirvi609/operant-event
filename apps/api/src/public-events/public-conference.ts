import type {
  ConferenceSetting,
  ConferenceStatus,
} from '@operant-event/database';

/** Conferences a visitor without an account may see. */
export const PUBLIC_CONFERENCE = {
  status: { notIn: ['DRAFT', 'ARCHIVED'] as ConferenceStatus[] },
  organization: { status: 'ACTIVE' as const },
};

const REGISTRABLE_STATUSES: ConferenceStatus[] = [
  'OPEN',
  'REVIEW',
  'REGISTRATION',
  'ONGOING',
];

interface ConferenceRules {
  status: ConferenceStatus;
  organization: { status: string };
  settings: ConferenceSetting | null;
}

/** Why nobody can register right now, or `null` when registration is open. */
export function registrationClosedReason(
  { status, organization, settings }: ConferenceRules,
  now: Date,
): string | null {
  if (
    organization.status !== 'ACTIVE' ||
    !REGISTRABLE_STATUSES.includes(status) ||
    !settings?.registrationEnabled
  ) {
    return 'Registration is not open for this conference.';
  }
  if (settings.registrationStartDate && now < settings.registrationStartDate) {
    return 'Registration has not opened yet.';
  }
  if (settings.registrationEndDate && now > settings.registrationEndDate) {
    return 'Registration has closed.';
  }
  return null;
}

export function areAbstractsOpen(
  { status, settings }: ConferenceRules,
  now: Date,
): boolean {
  return (
    status === 'OPEN' &&
    settings?.abstractEnabled === true &&
    (!settings.abstractStartDate || settings.abstractStartDate <= now) &&
    (!settings.abstractEndDate || now <= settings.abstractEndDate)
  );
}
