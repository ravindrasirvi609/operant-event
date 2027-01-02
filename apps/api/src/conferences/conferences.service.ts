import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { Prisma, ConferenceStatus } from '@operant-event/database';

import { assertRoomForEvent } from '../organizations/plan-room';

import { PrismaService } from '../common/prisma/prisma.service';

import { slugOr } from '../common/utils/slugify';

import { isValidConferenceStatusTransition } from './conference-status.util';

import { validateConferencePublishReadiness } from './conference-publish-validator';

import type { CreateConferenceDto } from './dto/create-conference.dto';
import type { UpdateConferenceDto } from './dto/update-conference.dto';

/** Without these an event would take abstracts that are only a title. Organizers change them in the form builder. */
const STARTING_FORM: Prisma.ConferenceFormFieldCreateWithoutConferenceInput[] =
  [
    {
      section: 'Abstract',
      fieldKey: 'abstract',
      label: 'Abstract',
      fieldType: 'LONG_TEXT',
      isRequired: true,
      sortOrder: 0,
    },
    {
      section: 'Authors',
      fieldKey: 'authors',
      label: 'Authors',
      fieldType: 'AUTHOR_BLOCK',
      isRequired: true,
      sortOrder: 1,
    },
  ];

@Injectable()
export class ConferencesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a conference inside an organization.
   */
  async create(
    organizationId: string,
    createdBy: string,
    dto: CreateConferenceDto,
  ) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    assertDates(startDate, endDate);

    const slug = slugOr('event', dto.slug ?? dto.name);

    const existing = await this.prisma.conference.findUnique({
      where: {
        organizationId_slug: {
          organizationId,
          slug,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `A conference with slug "${slug}" already exists in this organization.`,
      );
    }

    return this.prisma.conference.create({
      data: {
        organizationId,

        name: dto.name,

        slug,

        shortName: dto.shortName,

        description: dto.description,

        startDate,

        endDate,

        timezone: dto.timezone,

        venueName: dto.venueName,

        venueAddress: dto.venueAddress,

        city: dto.city,

        country: dto.country,

        website: dto.website,

        contactEmail: dto.contactEmail,

        status: 'DRAFT',

        createdBy,

        formFields: { create: STARTING_FORM },
      },
    });
  }

  /**
   * Organization-scoped conference list.
   *
   * Used by Organizer/Admin users.
   */
  async findAll(organizationId: string, conferenceIds?: string[]) {
    return this.prisma.conference.findMany({
      where: {
        organizationId,
        id: conferenceIds && { in: conferenceIds },
      },

      orderBy: {
        startDate: 'asc',
      },
    });
  }

  /**
   * Author-facing conference discovery.
   *
   * Authors do not need organization membership.
   *
   * Only OPEN conferences are returned because
   * OPEN is the published/accepting-submissions
   * state in the current conference lifecycle.
   */
  async findOpenForSubmission() {
    const now = new Date();
    return this.prisma.conference.findMany({
      // The same rules as abstractsClosedReason(), for a whole list.
      where: {
        status: 'OPEN',
        organization: { status: 'ACTIVE' },
        settings: {
          abstractEnabled: true,
          AND: [
            {
              OR: [
                { abstractStartDate: null },
                { abstractStartDate: { lte: now } },
              ],
            },
            {
              OR: [
                { abstractEndDate: null },
                { abstractEndDate: { gte: now } },
              ],
            },
          ],
        },
      },

      orderBy: [
        {
          startDate: 'asc',
        },
        {
          name: 'asc',
        },
      ],
    });
  }

  /**
   * Tenant-scoped conference lookup.
   *
   * Used by Organizer/Admin functionality.
   */
  async findOne(organizationId: string, conferenceId: string) {
    const conference = await this.prisma.conference.findFirst({
      where: {
        id: conferenceId,
        organizationId,
      },
    });

    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }

    return conference;
  }

  /**
   * Update conference.
   */
  async update(
    organizationId: string,
    conferenceId: string,
    dto: UpdateConferenceDto,
  ) {
    const conference = await this.findOne(organizationId, conferenceId);
    assertDates(
      dto.startDate ? new Date(dto.startDate) : conference.startDate,
      dto.endDate ? new Date(dto.endDate) : conference.endDate,
    );

    return this.prisma.conference.update({
      where: {
        id: conferenceId,
      },

      data: {
        ...(dto.name !== undefined && {
          name: dto.name,
        }),

        ...(dto.shortName !== undefined && {
          shortName: dto.shortName,
        }),

        ...(dto.description !== undefined && {
          description: dto.description,
        }),

        ...(dto.startDate !== undefined && {
          startDate: new Date(dto.startDate),
        }),

        ...(dto.endDate !== undefined && {
          endDate: new Date(dto.endDate),
        }),

        ...(dto.timezone !== undefined && {
          timezone: dto.timezone,
        }),

        ...(dto.venueName !== undefined && {
          venueName: dto.venueName,
        }),

        ...(dto.venueAddress !== undefined && {
          venueAddress: dto.venueAddress,
        }),

        ...(dto.city !== undefined && {
          city: dto.city,
        }),

        ...(dto.country !== undefined && {
          country: dto.country,
        }),

        ...(dto.website !== undefined && {
          website: dto.website,
        }),

        ...(dto.contactEmail !== undefined && {
          contactEmail: dto.contactEmail,
        }),
      },
    });
  }

  /**
   * Change conference lifecycle status.
   */
  async changeStatus(
    organizationId: string,
    conferenceId: string,
    status: ConferenceStatus,
  ) {
    // Opening has its own checks, whichever way it is asked for.
    if (status === 'OPEN') {
      return this.publish(organizationId, conferenceId);
    }

    const conference = await this.findOne(organizationId, conferenceId);

    if (!isValidConferenceStatusTransition(conference.status, status)) {
      throw new BadRequestException(
        `Cannot move a conference from ${conference.status} to ${status}.`,
      );
    }

    return this.prisma.conference.update({
      where: {
        id: conferenceId,
      },

      data: {
        status,
      },
    });
  }

  /**
   * Publish conference.
   *
   * Validates conference readiness before
   * moving it to OPEN.
   */
  async publish(organizationId: string, conferenceId: string) {
    const conference = await this.prisma.conference.findFirst({
      where: {
        id: conferenceId,
        organizationId,
      },

      include: {
        settings: true,
      },
    });

    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }

    if (!isValidConferenceStatusTransition(conference.status, 'OPEN')) {
      throw new BadRequestException(
        `Cannot publish a conference from status ${conference.status}.`,
      );
    }

    const errors = validateConferencePublishReadiness(conference.settings);

    if (errors.length > 0) {
      throw new BadRequestException({
        message: errors,
        error: 'ConferenceNotReadyToPublish',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      await assertRoomForEvent(tx, organizationId, conferenceId);
      return tx.conference.update({
        where: { id: conferenceId },
        data: { status: 'OPEN' },
      });
    });
  }
}

function assertDates(startDate: Date, endDate: Date): void {
  if (endDate < startDate) {
    throw new BadRequestException(
      'The end date must not be before the start date.',
    );
  }
}
