import type { PrismaService } from '../common/prisma/prisma.service';
import { normalizeEmail } from '../common/utils/same-email.util';

/**
 * Gives an account the speaker profiles that organizers made for its address.
 * Only a confirmed address counts: anybody can sign up with somebody else's.
 */
export async function linkSpeakerProfiles(
  prisma: Pick<PrismaService, 'user' | 'speaker'>,
  userId: string,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerifiedAt: true },
  });
  if (!user?.emailVerifiedAt) {
    return;
  }
  await prisma.speaker.updateMany({
    where: { userId: null, email: normalizeEmail(user.email) },
    data: { userId },
  });
}
