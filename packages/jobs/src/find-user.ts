import type { PrismaClient } from '@operant-event/database';

/** The confirmed account with this address, however its capitals were typed. */
export async function findUserByEmail(prisma: PrismaClient, email: string): Promise<{ id: string }> {
  // The database reads _ and % as wildcards here, so its answer is checked.
  const similar = await prisma.user.findMany({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true, email: true, emailVerifiedAt: true },
    orderBy: { createdAt: 'asc' },
  });
  const matching = similar.filter((user) => user.email.toLowerCase() === email.toLowerCase());
  const user = matching.find((candidate) => candidate.email === email) ?? matching[0];
  if (!user) {
    throw new Error(`No user found with email "${email}".`);
  }
  if (!user.emailVerifiedAt) {
    throw new Error(`The account "${email}" has not confirmed its email address yet.`);
  }
  return user;
}
