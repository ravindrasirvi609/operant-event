import type { Prisma } from '@prisma/client';

/**
 * Whether a registration type still has room. Locks the type until the
 * transaction ends, so two people can never both be given the last seat.
 */
export async function hasFreeSeat(tx: Prisma.TransactionClient, registrationTypeId: string): Promise<boolean> {
  const [type] = await tx.$queryRaw<Array<{ capacity: number | null }>>`
    SELECT "capacity" FROM "registration_types" WHERE "id" = ${registrationTypeId} FOR UPDATE`;
  if (!type) {
    return false;
  }
  if (type.capacity === null) {
    return true;
  }
  const taken = await tx.registration.count({
    where: { registrationTypeId, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
  });
  return taken < type.capacity;
}
