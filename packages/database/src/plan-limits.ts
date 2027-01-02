import type { ConferenceStatus, Organization, OrganizationPlan, Prisma } from '@prisma/client';

const DAY_MS = 86_400_000;

/** `null` means no limit. */
export interface PlanLimits {
  activeEvents: number | null;
  registrationsPerEvent: number | null;
  members: number | null;
}

export const PLAN_LIMITS: Record<OrganizationPlan, PlanLimits> = {
  FREE: { activeEvents: 1, registrationsPerEvent: 100, members: 3 },
  STARTER: { activeEvents: 5, registrationsPerEvent: 1000, members: 15 },
  PRO: { activeEvents: null, registrationsPerEvent: null, members: null },
};

/** Published and not finished: these count as active events. */
export const ACTIVE_EVENT_STATUSES: ConferenceStatus[] = ['OPEN', 'REVIEW', 'REGISTRATION', 'ONGOING'];

/** Registrations that no longer take a place. */
const GIVEN_UP = ['CANCELLED', 'REFUNDED'] as const;

/** Everything that decides the limits of an organization. */
export const PLAN_FIELDS = {
  plan: true,
  planExpiresAt: true,
  maxActiveEvents: true,
  maxRegistrationsPerEvent: true,
  maxMembers: true,
} as const;

export type PlanFields = Pick<Organization, keyof typeof PLAN_FIELDS>;

export function isPlanExpired({ planExpiresAt }: Pick<PlanFields, 'planExpiresAt'>, now = new Date()): boolean {
  // Stored as the start of the last day, and the whole day still counts.
  return planExpiresAt !== null && now.getTime() >= planExpiresAt.getTime() + DAY_MS;
}

/** Limits agreed with an organization belong to its plan, so they end with it. */
export function limitsOf(organization: PlanFields, now = new Date()): PlanLimits {
  if (isPlanExpired(organization, now)) {
    return PLAN_LIMITS.FREE;
  }
  const limits = PLAN_LIMITS[organization.plan];
  return {
    activeEvents: organization.maxActiveEvents ?? limits.activeEvents,
    registrationsPerEvent: organization.maxRegistrationsPerEvent ?? limits.registrationsPerEvent,
    members: organization.maxMembers ?? limits.members,
  };
}

/**
 * Whether the organizer's plan has room for one more registration. Locks the
 * event until the transaction ends, so that two people can never both take the
 * last place. Call it before hasFreeSeat(): everybody locks in the same order.
 */
export async function planHasRoomForRegistration(
  tx: Prisma.TransactionClient,
  conferenceId: string,
): Promise<boolean> {
  const { organization } = await tx.conference.findUniqueOrThrow({
    where: { id: conferenceId },
    select: { organization: { select: PLAN_FIELDS } },
  });
  const limit = limitsOf(organization).registrationsPerEvent;
  if (limit === null) {
    return true;
  }
  await tx.$queryRaw`SELECT "id" FROM "conferences" WHERE "id" = ${conferenceId} FOR NO KEY UPDATE`;
  const taken = await tx.registration.count({
    where: { conferenceId, status: { notIn: [...GIVEN_UP] } },
  });
  return taken < limit;
}
