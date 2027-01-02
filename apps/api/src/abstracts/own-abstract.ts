import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../common/prisma/prisma.service';
import { isSameEmail } from '../common/utils/same-email.util';

/** Whether this person submitted the abstract or is one of its authors. */
export async function isOwnAbstract(
  prisma: Pick<PrismaService, 'abstract' | 'user'>,
  userId: string,
  abstractId: string,
): Promise<boolean> {
  const [abstract, user] = await Promise.all([
    prisma.abstract.findUnique({
      where: { id: abstractId },
      select: {
        submittedBy: true,
        authors: { select: { author: { select: { email: true } } } },
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
  ]);
  return (
    abstract !== null &&
    (abstract.submittedBy === userId ||
      abstract.authors.some(({ author }) =>
        isSameEmail(author.email, user?.email),
      ))
  );
}

/**
 * One person may organize, review and submit at the same event, but never
 * judge their own work.
 */
export async function assertNotOwnAbstract(
  prisma: Pick<PrismaService, 'abstract' | 'user'>,
  userId: string,
  abstractId: string,
  message: string,
): Promise<void> {
  if (await isOwnAbstract(prisma, userId, abstractId)) {
    throw new ConflictException(message);
  }
}
