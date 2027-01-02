import type { PrismaService } from '../prisma/prisma.service';
import { isSameEmail } from './same-email.util';

/** The account with this address, however its capitals were typed. */
export async function findUserByEmail(
  prisma: Pick<PrismaService, 'user'>,
  email: string,
) {
  const exact = await prisma.user.findUnique({ where: { email } });
  if (exact) {
    return exact;
  }
  // The database reads _ and % as wildcards here, so its answer is checked.
  const similar = await prisma.user.findMany({
    where: { email: { equals: email.trim(), mode: 'insensitive' } },
    orderBy: { createdAt: 'asc' },
  });
  return similar.find((user) => isSameEmail(user.email, email)) ?? null;
}
