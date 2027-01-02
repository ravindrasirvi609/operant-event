import { ConflictException } from '@nestjs/common';
import {
  ACTIVE_EVENT_STATUSES,
  limitsOf,
  PLAN_FIELDS,
  type PlanLimits,
  type Prisma,
} from '@operant-event/database';

/**
 * The limits of an organization. Its row stays locked until the transaction
 * ends, so that two requests can never both take the last place.
 */
async function lockLimits(
  tx: Prisma.TransactionClient,
  organizationId: string,
): Promise<PlanLimits> {
  await tx.$queryRaw`SELECT "id" FROM "organizations" WHERE "id" = ${organizationId} FOR UPDATE`;
  return limitsOf(
    await tx.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: PLAN_FIELDS,
    }),
  );
}

/** Call it before publishing this event. Drafts and finished events are free. */
export async function assertRoomForEvent(
  tx: Prisma.TransactionClient,
  organizationId: string,
  conferenceId: string,
): Promise<void> {
  const { activeEvents } = await lockLimits(tx, organizationId);
  if (activeEvents === null) {
    return;
  }
  const active = await tx.conference.count({
    where: {
      organizationId,
      id: { not: conferenceId },
      status: { in: ACTIVE_EVENT_STATUSES },
    },
  });
  if (active >= activeEvents) {
    throw new ConflictException(
      `Your plan allows ${activeEvents} published ${activeEvents === 1 ? 'event' : 'events'} at a time. Complete one that is over, or ask us for a bigger plan.`,
    );
  }
}

/** Call it before inviting or reactivating somebody. Open invitations take a place too. */
export async function assertRoomForMember(
  tx: Prisma.TransactionClient,
  organizationId: string,
): Promise<void> {
  const { members } = await lockLimits(tx, organizationId);
  if (members === null) {
    return;
  }
  const taken = await tx.organizationMembership.count({
    where: { organizationId, status: { in: ['ACTIVE', 'INVITED'] } },
  });
  if (taken >= members) {
    throw new ConflictException(
      `Your plan allows ${members} team ${members === 1 ? 'member' : 'members'}, open invitations included. Deactivate somebody, or ask us for a bigger plan.`,
    );
  }
}
