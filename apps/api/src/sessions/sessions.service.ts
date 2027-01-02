
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { toInstant } from '../common/utils/event-time.util';
import { ScheduleConflictService } from './schedule-conflict.service';
import type { CreateSessionDto } from './dto/create-session.dto';
import type { UpdateSessionDto } from './dto/update-session.dto';
import type { SpeakerAssignmentDto } from './dto/assign-speakers.dto';

const PROGRAM_INCLUDE = {
  // Whoever shows the programme needs the zone its times are read in.
  conference: { select: { timezone: true } },
  track: true,
  speakers: { include: { speaker: true } },
  presentations: {
    orderBy: { startTime: 'asc' as const },
    include: {
      abstract: {
        select: {
          id: true,
          title: true,
          submissionNumber: true,
        },
      },
      speaker: {
        select: {
          id: true,
          name: true,
          designation: true,
          institution: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduleConflictService: ScheduleConflictService,
  ) {}

  async create(
    organizationId: string,
    conferenceId: string,
    dto: CreateSessionDto,
  ) {
    const conference = await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    this.assertSessionDateInConference(
      dto.sessionDate,
      conference.startDate,
      conference.endDate,
    );

    const startTime = toInstant(dto.startTime, conference.timezone);
    const endTime = toInstant(dto.endTime, conference.timezone);

    this.scheduleConflictService.assertValidWindow(startTime, endTime);

    await this.assertTrackInConference(conferenceId, dto.trackId);

    return this.prisma.programSession.create({
      data: {
        conferenceId,
        trackId: dto.trackId,
        title: dto.title,
        description: dto.description,
        room: dto.room,
        sessionDate: new Date(dto.sessionDate),
        startTime,
        endTime,
        sessionType: dto.sessionType,
        status: 'DRAFT',
      },
    });
  }

  async update(
    organizationId: string,
    sessionId: string,
    dto: UpdateSessionDto,
  ) {
    const session = await this.assertSessionInOrganization(
      organizationId,
      sessionId,
    );

    const conference = await this.assertConferenceInOrganization(
      organizationId,
      session.conferenceId,
    );

    const sessionDate = dto.sessionDate ?? session.sessionDate.toISOString();

    this.assertSessionDateInConference(
      sessionDate,
      conference.startDate,
      conference.endDate,
    );

    const startTime = dto.startTime
      ? toInstant(dto.startTime, conference.timezone)
      : session.startTime;

    const endTime = dto.endTime
      ? toInstant(dto.endTime, conference.timezone)
      : session.endTime;

    this.scheduleConflictService.assertValidWindow(startTime, endTime);

    await this.assertTrackInConference(session.conferenceId, dto.trackId);

    const updated = await this.prisma.programSession.update({
      where: { id: sessionId },
      data: {
        ...(dto.trackId !== undefined && { trackId: dto.trackId }),
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.room !== undefined && { room: dto.room.trim() }),
        ...(dto.sessionDate !== undefined && {
          sessionDate: new Date(dto.sessionDate),
        }),
        ...(dto.sessionType !== undefined && { sessionType: dto.sessionType }),
        startTime,
        endTime,
      },
    });

    // Keep published-program versioning behavior.
    if (session.status === 'PUBLISHED') {
      await this.prisma.conference.update({
        where: { id: session.conferenceId },
        data: { scheduleVersion: { increment: 1 } },
      });
    }

    return updated;
  }

  async publish(organizationId: string, sessionId: string) {
    await this.assertSessionInOrganization(organizationId, sessionId);

    return this.prisma.programSession.update({
      where: { id: sessionId },
      data: { status: 'PUBLISHED' },
    });
  }

  async assignSpeakers(
    organizationId: string,
    sessionId: string,
    assignments: SpeakerAssignmentDto[],
  ) {
    const session = await this.assertSessionInOrganization(
      organizationId,
      sessionId,
    );

    await this.assertSpeakersInConference(
      session.conferenceId,
      assignments.map(({ speakerId }) => speakerId),
    );

    const settings = await this.prisma.conferenceSetting.findUnique({
      where: { conferenceId: session.conferenceId },
    });

    if (settings?.preventSpeakerOverlap) {
      for (const assignment of assignments) {
        await this.scheduleConflictService.assertNoSpeakerOverlap(
          assignment.speakerId,
          sessionId,
          {
            startTime: session.startTime,
            endTime: session.endTime,
          },
        );
      }
    }

    const chair = assignments.find(
      (assignment) => assignment.role === 'CHAIR',
    );

    const coChair = assignments.find(
      (assignment) => assignment.role === 'CO_CHAIR',
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.sessionSpeaker.deleteMany({ where: { sessionId } });

      await tx.sessionSpeaker.createMany({
        data: assignments.map((assignment) => ({
          sessionId,
          speakerId: assignment.speakerId,
          role: assignment.role,
        })),
      });

      return tx.programSession.update({
        where: { id: sessionId },
        data: {
          chairId: chair?.speakerId ?? null,
          coChairId: coChair?.speakerId ?? null,
        },
      });
    });
  }

  private async assertTrackInConference(
    conferenceId: string,
    trackId: string | undefined,
  ): Promise<void> {
    if (!trackId) {
      return;
    }
    const track = await this.prisma.conferenceTrack.findFirst({
      where: { id: trackId, conferenceId },
      select: { id: true },
    });
    if (!track) {
      throw new BadRequestException(
        'The selected track does not belong to this conference.',
      );
    }
  }

  private async assertSpeakersInConference(
    conferenceId: string,
    speakerIds: string[],
  ): Promise<void> {
    const uniqueIds = [...new Set(speakerIds)];
    if (uniqueIds.length === 0) {
      return;
    }
    const found = await this.prisma.speaker.count({
      where: { id: { in: uniqueIds }, conferenceId },
    });
    if (found !== uniqueIds.length) {
      throw new BadRequestException(
        'One or more speakers do not belong to this conference.',
      );
    }
  }

  findAllPublished(conferenceId: string) {
    return this.prisma.programSession.findMany({
      where: { conferenceId, status: 'PUBLISHED' },
      orderBy: { startTime: 'asc' },
      include: PROGRAM_INCLUDE,
    });
  }

  async findOneForOrganizer(organizationId: string, sessionId: string) {
    const session = await this.prisma.programSession.findFirst({
      where: { id: sessionId, conference: { organizationId } },
      include: PROGRAM_INCLUDE,
    });

    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    return session;
  }

  async findAllForOrganizer(
    organizationId: string,
    conferenceId: string,
  ) {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    return this.prisma.programSession.findMany({
      where: { conferenceId },
      orderBy: { startTime: 'asc' },
      include: PROGRAM_INCLUDE,
    });
  }

  private async assertConferenceInOrganization(
    organizationId: string,
    conferenceId: string,
  ) {
    const conference = await this.prisma.conference.findFirst({
      where: { id: conferenceId, organizationId },
    });

    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }

    return conference;
  }

  private assertSessionDateInConference(
    sessionDateInput: string | Date,
    conferenceStartDate: Date,
    conferenceEndDate: Date,
  ): void {
    const sessionDate = this.toCalendarDate(sessionDateInput);
    const startDate = this.toCalendarDate(conferenceStartDate);
    const endDate = this.toCalendarDate(conferenceEndDate);

    if (
      !sessionDate ||
      !startDate ||
      !endDate ||
      sessionDate < startDate ||
      sessionDate > endDate
    ) {
      throw new BadRequestException(
        `Session date must be between ${startDate ?? 'unknown'} and ${endDate ?? 'unknown'}.`,
      );
    }
  }

  private toCalendarDate(value: string | Date): string | null {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        return null;
      }

      return value.toISOString().slice(0, 10);
    }

    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);

    if (!match) {
      return null;
    }

    const date = new Date(`${match[1]}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== match[1]
    ) {
      return null;
    }

    return match[1];
  }

  private async assertSessionInOrganization(
    organizationId: string,
    sessionId: string,
  ) {
    const session = await this.prisma.programSession.findFirst({
      where: { id: sessionId, conference: { organizationId } },
    });

    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    return session;
  }
}
