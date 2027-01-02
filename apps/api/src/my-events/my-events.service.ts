import { Injectable } from '@nestjs/common';
import type { Prisma } from '@operant-event/database';
import { CONFERENCE_SUMMARY } from '../common/prisma/conference-summary';
import { PrismaService } from '../common/prisma/prisma.service';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { permissionsAt } from '../common/permissions/scoped-access';

const DAY = 86_400_000;

/** Everything one person does at one event. `null` means: not that. */
interface MyRoles {
  registrations: {
    id: string;
    registrationNumber: string;
    status: string;
    category: string;
  }[];
  abstracts: { total: number; needRevision: number } | null;
  reviews: { total: number; open: number } | null;
  talks: { sessions: number } | null;
  team: { organizationId: string; roles: string[]; canCheckIn: boolean } | null;
}

/**
 * The same person can attend one event, review for the next and volunteer at a
 * third, or do all of that at one. This puts it together per event, whoever
 * organizes it.
 */
@Injectable()
export class MyEventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string) {
    const [registrations, abstracts, reviewer, assignments, speakers, members] =
      await Promise.all([
        this.prisma.registration.findMany({
          where: { userId, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
          orderBy: { registeredAt: 'desc' },
          select: {
            id: true,
            conferenceId: true,
            registrationNumber: true,
            status: true,
            registrationType: {
              select: { category: { select: { name: true } } },
            },
          },
        }),
        this.prisma.abstract.findMany({
          where: { submittedBy: userId },
          select: { conferenceId: true, status: true },
        }),
        this.prisma.reviewerConference.findMany({
          where: { reviewer: { userId, status: 'ACTIVE' } },
          select: { conferenceId: true },
        }),
        this.prisma.reviewAssignment.findMany({
          where: {
            reviewer: { userId },
            status: { notIn: ['CANCELLED', 'DECLINED'] },
          },
          select: { conferenceId: true, status: true },
        }),
        this.prisma.speaker.findMany({
          where: { userId },
          select: {
            id: true,
            conferenceId: true,
            sessions: {
              where: { session: { status: 'PUBLISHED' } },
              select: { sessionId: true },
            },
            presentations: {
              where: { session: { status: 'PUBLISHED' } },
              select: { sessionId: true },
            },
          },
        }),
        this.findMemberships(userId),
      ]);

    const events = new Map<string, MyRoles>();
    const at = (conferenceId: string): MyRoles => {
      const roles = events.get(conferenceId) ?? {
        registrations: [],
        abstracts: null,
        reviews: null,
        talks: null,
        team: null,
      };
      events.set(conferenceId, roles);
      return roles;
    };

    for (const { conferenceId, registrationType, ...rest } of registrations) {
      at(conferenceId).registrations.push({
        ...rest,
        category: registrationType.category.name,
      });
    }
    for (const { conferenceId, status } of abstracts) {
      const mine = (at(conferenceId).abstracts ??= {
        total: 0,
        needRevision: 0,
      });
      mine.total += 1;
      mine.needRevision += status === 'REVISION_REQUIRED' ? 1 : 0;
    }
    for (const { conferenceId } of reviewer) {
      at(conferenceId).reviews = { total: 0, open: 0 };
    }
    for (const { conferenceId, status } of assignments) {
      const mine = (at(conferenceId).reviews ??= { total: 0, open: 0 });
      mine.total += 1;
      mine.open += status === 'COMPLETED' ? 0 : 1;
    }
    for (const { conferenceId, sessions, presentations } of speakers) {
      const ids = [...sessions, ...presentations].map((row) => row.sessionId);
      const mine = (at(conferenceId).talks ??= { sessions: 0 });
      mine.sessions += new Set(ids).size;
    }

    const places: Prisma.ConferenceWhereInput[] = [
      { id: { in: [...events.keys()] } },
    ];
    for (const { organizationId, roles } of members) {
      const scopes = roles.flatMap((role) => role.scopes);
      places.push({
        organizationId,
        status: { not: 'ARCHIVED' },
        id: { in: scopes.map(({ conferenceId }) => conferenceId) },
      });
      if (roles.some((role) => role.scopes.length === 0)) {
        // Somebody in the whole organization works at all its events, but the
        // finished ones would bury the rest.
        places.push({
          organizationId,
          status: { notIn: ['COMPLETED', 'ARCHIVED'] },
          endDate: { gte: new Date(Date.now() - DAY) },
        });
      }
    }
    const conferences = await this.prisma.conference.findMany({
      where: { OR: places },
      orderBy: { startDate: 'asc' },
      select: { ...CONFERENCE_SUMMARY.select, organizationId: true },
    });

    return conferences.map(({ organizationId, ...conference }) => {
      const roles = at(conference.id);
      const membership = members.find(
        (member) => member.organizationId === organizationId,
      );
      const here = membership?.roles.filter(
        ({ scopes }) =>
          scopes.length === 0 ||
          scopes.some(({ conferenceId }) => conferenceId === conference.id),
      );
      if (here?.length) {
        roles.team = {
          organizationId,
          roles: here.map(({ name }) => name),
          canCheckIn: permissionsAt(here, { conferenceId: conference.id }).has(
            PERMISSIONS.CHECKIN_MANAGE,
          ),
        };
      }
      return { conference, ...roles };
    });
  }

  private async findMemberships(userId: string) {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE' },
      },
      select: {
        organizationId: true,
        roles: {
          select: {
            scopes: { select: { conferenceId: true, trackId: true } },
            role: {
              select: {
                name: true,
                permissions: { select: { permission: true } },
              },
            },
          },
        },
      },
    });
    return memberships.map(({ organizationId, roles }) => ({
      organizationId,
      roles: roles.map(({ scopes, role }) => ({
        name: role.name,
        scopes,
        permissions: role.permissions.map(({ permission }) => permission),
      })),
    }));
  }
}
