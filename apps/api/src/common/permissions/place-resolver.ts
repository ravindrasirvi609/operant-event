import type { PrismaService } from '../prisma/prisma.service';
import type { Place } from './scoped-access';

type Found = {
  conferenceId: string | null;
  trackId?: string | null;
} | null;
type Lookup = (prisma: PrismaService, id: string) => Promise<Found>;

const inConference = { select: { conferenceId: true } } as const;
const inTrack = { select: { conferenceId: true, trackId: true } } as const;

/** How to get from a record's id to the conference (and track) it belongs to. */
const LOOKUPS = {
  conference: (_, id) => Promise.resolve({ conferenceId: id }),
  abstract: (prisma, id) =>
    prisma.abstract.findUnique({ where: { id }, ...inTrack }),
  reviewAssignment: async (prisma, id) =>
    (
      await prisma.reviewAssignment.findUnique({
        where: { id },
        select: { abstract: inTrack },
      })
    )?.abstract ?? null,
  order: (prisma, id) =>
    prisma.order.findUnique({ where: { id }, ...inConference }),
  certificate: (prisma, id) =>
    prisma.certificate.findUnique({ where: { id }, ...inConference }),
  registrationCategory: (prisma, id) =>
    prisma.registrationCategory.findUnique({ where: { id }, ...inConference }),
  session: (prisma, id) =>
    prisma.programSession.findUnique({ where: { id }, ...inConference }),
  presentation: async (prisma, id) =>
    (
      await prisma.presentationAssignment.findUnique({
        where: { id },
        select: { session: inConference },
      })
    )?.session ?? null,
  speaker: (prisma, id) =>
    prisma.speaker.findUnique({ where: { id }, ...inConference }),
  exhibitor: (prisma, id) =>
    prisma.exhibitor.findUnique({ where: { id }, ...inConference }),
  exhibitorStaff: async (prisma, id) =>
    (
      await prisma.exhibitorStaff.findUnique({
        where: { id },
        select: { exhibitor: inConference },
      })
    )?.exhibitor ?? null,
  exportJob: (prisma, id) =>
    prisma.exportJob.findUnique({ where: { id }, ...inConference }),
  importJob: (prisma, id) =>
    prisma.importJob.findUnique({ where: { id }, ...inConference }),
} satisfies Record<string, Lookup>;

export type ScopedEntity = keyof typeof LOOKUPS;

/** `id` comes straight from the request, before any validation. */
export async function findPlace(
  prisma: PrismaService,
  entity: ScopedEntity,
  id: unknown,
): Promise<Place | undefined> {
  if (typeof id !== 'string' || id === '') {
    return undefined;
  }
  const lookup: Lookup = LOOKUPS[entity];
  const found = await lookup(prisma, id);
  return found?.conferenceId
    ? { conferenceId: found.conferenceId, trackId: found.trackId }
    : undefined;
}
