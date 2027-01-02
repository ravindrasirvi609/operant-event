import { Injectable, NotFoundException } from '@nestjs/common';
import { CONFERENCE_SUMMARY } from '../common/prisma/conference-summary';
import { PrismaService } from '../common/prisma/prisma.service';
import type { UpdateMyProfileDto } from './dto/update-my-profile.dto';

const PROFILE = {
  id: true,
  name: true,
  designation: true,
  institution: true,
  country: true,
  bio: true,
} as const;

/** A speaker's own view: their profile and sessions at each event. */
@Injectable()
export class MyTalksService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string) {
    const profiles = await this.prisma.speaker.findMany({
      where: { userId },
      select: { ...PROFILE, conference: CONFERENCE_SUMMARY },
      orderBy: { conference: { startDate: 'asc' } },
    });
    const ids = profiles.map(({ id }) => id);
    const isMine = { in: ids };
    const sessions = await this.prisma.programSession.findMany({
      // A draft can still move, and is not in the programme either.
      where: {
        status: 'PUBLISHED',
        OR: [
          { speakers: { some: { speakerId: isMine } } },
          { presentations: { some: { speakerId: isMine } } },
          { chairId: isMine },
          { coChairId: isMine },
        ],
      },
      orderBy: { startTime: 'asc' },
      select: {
        id: true,
        conferenceId: true,
        title: true,
        room: true,
        startTime: true,
        endTime: true,
        chairId: true,
        coChairId: true,
        speakers: {
          where: { speakerId: isMine },
          select: { speakerId: true, role: true },
        },
        presentations: {
          where: { speakerId: isMine },
          orderBy: { startTime: 'asc' },
          select: {
            id: true,
            speakerId: true,
            title: true,
            startTime: true,
            endTime: true,
            abstract: { select: { title: true } },
          },
        },
      },
    });

    return profiles.map((profile) => ({
      ...profile,
      sessions: sessions.flatMap(
        ({ speakers, presentations, chairId, coChairId, ...session }) => {
          const talks = presentations
            .filter(({ speakerId }) => speakerId === profile.id)
            .map(({ id, title, abstract, startTime, endTime }) => ({
              id,
              title: title ?? abstract?.title ?? null,
              startTime,
              endTime,
            }));
          const roles = new Set([
            ...speakers
              .filter(({ speakerId }) => speakerId === profile.id)
              .map(({ role }) => role),
            ...(chairId === profile.id ? ['CHAIR'] : []),
            ...(coChairId === profile.id ? ['CO_CHAIR'] : []),
          ]);
          if (roles.size === 0 && talks.length > 0) {
            roles.add('SPEAKER');
          }
          return roles.size > 0
            ? [{ ...session, roles: [...roles], talks }]
            : [];
        },
      ),
    }));
  }

  async updateProfile(
    userId: string,
    speakerId: string,
    dto: UpdateMyProfileDto,
  ) {
    const mine = await this.prisma.speaker.findFirst({
      where: { id: speakerId, userId },
      select: { id: true },
    });
    if (!mine) {
      throw new NotFoundException('Speaker profile not found.');
    }
    return this.prisma.speaker.update({
      where: { id: speakerId },
      data: {
        name: dto.name,
        designation: dto.designation,
        institution: dto.institution,
        country: dto.country,
        bio: dto.bio,
      },
      select: PROFILE,
    });
  }
}
