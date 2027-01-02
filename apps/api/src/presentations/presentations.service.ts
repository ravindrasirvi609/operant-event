
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { ScheduleConflictService } from '../sessions/schedule-conflict.service';
import { toInstant } from '../common/utils/event-time.util';
import { isUniqueConstraintViolation } from '../common/utils/prisma-errors.util';
import type { AssignPresentationDto } from './dto/assign-presentation.dto';
import type { UpdatePresentationDto } from './dto/update-presentation.dto';

@Injectable()
export class PresentationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduleConflictService: ScheduleConflictService,
  ) {}

  private async validateSpeaker(
    speakerId: string | null | undefined,
    conferenceId: string,
  ) {
    if (!speakerId) {
      return;
    }

    const speaker = await this.prisma.speaker.findFirst({
      where: {
        id: speakerId,
        conferenceId,
      },
      select: { id: true },
    });

    if (!speaker) {
      throw new BadRequestException(
        'Selected presenter does not belong to this conference.',
      );
    }
  }

  async assign(
    organizationId: string,
    sessionId: string,
    dto: AssignPresentationDto,
  ) {
    const session = await this.prisma.programSession.findFirst({
      where: { id: sessionId, conference: { organizationId } },
      include: { conference: { select: { timezone: true } } },
    });

    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    const abstractId = dto.abstractId?.trim() || null;
    const title = dto.title?.trim() || null;
    const speakerName = dto.speakerName?.trim() || null;
    const speakerAffiliation = dto.speakerAffiliation?.trim() || null;

    if (!abstractId && !title) {
      throw new BadRequestException(
        'Select an abstract or enter a presentation title.',
      );
    }

    let abstractTitle: string | null = null;

    if (abstractId) {
      const abstract = await this.prisma.abstract.findFirst({
        where: {
          id: abstractId,
          conferenceId: session.conferenceId,
        },
      });

      if (!abstract) {
        throw new NotFoundException(
          'Abstract not found in this conference.',
        );
      }

      if (abstract.status !== 'ACCEPTED') {
        throw new BadRequestException(
          'Only an ACCEPTED abstract can be scheduled into a session.',
        );
      }

      abstractTitle = abstract.title;
    }

    await this.validateSpeaker(dto.speakerId, session.conferenceId);

    const { timezone } = session.conference;
    const startTime = toInstant(dto.startTime, timezone);
    const endTime = toInstant(dto.endTime, timezone);

    this.scheduleConflictService.assertValidWindow(startTime, endTime);
    this.scheduleConflictService.assertPresentationWithinSession(session, {
      startTime,
      endTime,
    });

    if (abstractId) {
      await this.scheduleConflictService.assertNoAbstractDoubleBooking(
        abstractId,
        sessionId,
        { startTime, endTime },
      );
    }

    try {
      return await this.prisma.presentationAssignment.create({
        data: {
          sessionId,
          abstractId,
          title: title ?? abstractTitle,
          speakerId: dto.speakerId || null,
          speakerName,
          speakerAffiliation,
          presentationType: dto.presentationType,
          startTime,
          endTime,
          sortOrder: dto.sortOrder ?? 0,
        },
        include: {
          abstract: true,
          speaker: true,
        },
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'This abstract is already scheduled into this session.',
        );
      }

      throw error;
    }
  }

  async findAllForSession(organizationId: string, sessionId: string) {
    const session = await this.prisma.programSession.findFirst({
      where: { id: sessionId, conference: { organizationId } },
    });

    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    return this.prisma.presentationAssignment.findMany({
      where: { sessionId },
      include: {
        abstract: true,
        speaker: true,
      },
      orderBy: [{ startTime: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async update(
    organizationId: string,
    presentationId: string,
    dto: UpdatePresentationDto,
  ) {
    const presentation = await this.assertPresentationInOrganization(
      organizationId,
      presentationId,
    );

    if (dto.speakerId !== undefined) {
      await this.validateSpeaker(
        dto.speakerId,
        presentation.session.conferenceId,
      );
    }

    const { timezone } = presentation.session.conference;

    const startTime = dto.startTime
      ? toInstant(dto.startTime, timezone)
      : presentation.startTime;

    const endTime = dto.endTime
      ? toInstant(dto.endTime, timezone)
      : presentation.endTime;

    this.scheduleConflictService.assertValidWindow(startTime, endTime);
    this.scheduleConflictService.assertPresentationWithinSession(
      presentation.session,
      { startTime, endTime },
    );

    if (presentation.abstractId) {
      await this.scheduleConflictService.assertNoAbstractDoubleBooking(
        presentation.abstractId,
        presentation.sessionId,
        { startTime, endTime },
      );
    }

    return this.prisma.presentationAssignment.update({
      where: { id: presentationId },
      data: {
        ...(dto.title !== undefined && {
          title: dto.title?.trim() || null,
        }),
        ...(dto.speakerName !== undefined && {
          speakerName: dto.speakerName?.trim() || null,
        }),
        ...(dto.speakerAffiliation !== undefined && {
          speakerAffiliation: dto.speakerAffiliation?.trim() || null,
        }),
        ...(dto.speakerId !== undefined && {
          speakerId: dto.speakerId || null,
        }),
        ...(dto.presentationType !== undefined && {
          presentationType: dto.presentationType,
        }),
        ...(dto.sortOrder !== undefined && {
          sortOrder: dto.sortOrder,
        }),
        startTime,
        endTime,
      },
      include: {
        abstract: true,
        speaker: true,
      },
    });
  }

  async remove(organizationId: string, presentationId: string) {
    await this.assertPresentationInOrganization(
      organizationId,
      presentationId,
    );

    await this.prisma.presentationAssignment.delete({
      where: { id: presentationId },
    });
  }

  private async assertPresentationInOrganization(
    organizationId: string,
    presentationId: string,
  ) {
    const presentation = await this.prisma.presentationAssignment.findFirst({
      where: {
        id: presentationId,
        session: { conference: { organizationId } },
      },
      include: {
        session: {
          include: { conference: { select: { timezone: true } } },
        },
      },
    });

    if (!presentation) {
      throw new NotFoundException('Presentation not found.');
    }

    return presentation;
  }
}
