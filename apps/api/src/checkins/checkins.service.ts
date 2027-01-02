
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import type { CheckinDto } from './dto/checkin.dto';

const CHECKED_IN_ELIGIBLE_STATUSES = ['CONFIRMED', 'CHECKED_IN'];

const ATTENDEE = {
  user: { select: { firstName: true, lastName: true } },
  registrationType: { select: { category: { select: { name: true } } } },
} as const;

@Injectable()
export class CheckinsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve, validate and record a check-in atomically. */
  async checkin(organizationId: string, dto: CheckinDto) {
    await this.assertConferenceInOrganization(
      organizationId,
      dto.conferenceId,
    );

    await this.assertSessionInConference(dto.conferenceId, dto.sessionId);

    const registration = await this.resolveRegistration(dto);

    if (!registration) {
      throw new NotFoundException('No matching registration found.');
    }

    if (!CHECKED_IN_ELIGIBLE_STATUSES.includes(registration.status)) {
      throw new BadRequestException(
        `This registration is ${registration.status} and cannot be checked in.`,
      );
    }

    // So that staff can see whose ticket they scanned.
    const attendee = {
      name: `${registration.user.firstName} ${registration.user.lastName}`.trim(),
      registrationNumber: registration.registrationNumber,
      category: registration.registrationType.category.name,
    };

    return this.prisma.$transaction(async (tx) => {
      // Serialize scans for this registration, including concurrent scans.
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "registrations"
        WHERE "id" = ${registration.id}
        FOR UPDATE
      `;

      // Main-event scans must always be idempotent.
      // Re-entry must never create a duplicate main-event check-in.
      if (dto.checkinType === 'MAIN_EVENT') {
        const existing = await tx.checkin.findFirst({
          where: {
            conferenceId: dto.conferenceId,
            registrationId: registration.id,
            checkinType: 'MAIN_EVENT',
          },
          orderBy: { checkedInAt: 'asc' },
        });

        if (existing) {
          return { checkin: existing, reused: true as const, attendee };
        }
      }

      // Other check-in types retain the existing default behavior.
      // A check-in does not say which session it was for, but its attendance does:
      // without this, somebody checked in to one session was refused at the next.
      const isFirstTimeInSession =
        dto.sessionId !== undefined &&
        (await tx.attendance.findFirst({
          where: { registrationId: registration.id, sessionId: dto.sessionId },
          select: { id: true },
        })) === null;

      if (
        dto.checkinType !== 'MAIN_EVENT' &&
        !dto.allowReentry &&
        !isFirstTimeInSession
      ) {
        const existing = await tx.checkin.findFirst({
          where: {
            conferenceId: dto.conferenceId,
            registrationId: registration.id,
            checkinType: dto.checkinType,
          },
          orderBy: { checkedInAt: 'asc' },
        });

        if (existing) {
          return { checkin: existing, reused: true as const, attendee };
        }
      }

      const checkin = await tx.checkin.create({
        data: {
          conferenceId: dto.conferenceId,
          registrationId: registration.id,
          checkinType: dto.checkinType,
          deviceId: dto.deviceId,
        },
      });

      await tx.attendance.create({
        data: {
          conferenceId: dto.conferenceId,
          registrationId: registration.id,
          sessionId: dto.sessionId,
        },
      });

      if (registration.status !== 'CHECKED_IN') {
        await tx.registration.update({
          where: { id: registration.id },
          data: { status: 'CHECKED_IN' },
        });
      }

      return { checkin, reused: false as const, attendee };
    });

  }

  async findAllForConference(
    organizationId: string,
    conferenceId: string,
  ) {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    return this.prisma.checkin.findMany({
      where: { conferenceId },
      orderBy: { checkedInAt: 'desc' },
      include: { registration: true },
    });
  }

  private async assertSessionInConference(
    conferenceId: string,
    sessionId: string | undefined,
  ): Promise<void> {
    if (!sessionId) {
      return;
    }
    const session = await this.prisma.programSession.findFirst({
      where: { id: sessionId, conferenceId },
      select: { id: true },
    });
    if (!session) {
      throw new BadRequestException(
        'The selected session does not belong to this conference.',
      );
    }
  }

  private async resolveRegistration(dto: CheckinDto) {
    const who = dto.qrCode
      ? { qrCode: dto.qrCode }
      : dto.registrationNumber
        ? { registrationNumber: dto.registrationNumber }
        : dto.email
          ? { user: { email: dto.email } }
          : null;
    if (!who) {
      throw new BadRequestException(
        'Provide a qrCode, registrationNumber, or email to resolve a registration.',
      );
    }
    // An email can match several: a cancelled registration and the new one, or
    // two categories. The one that opens the door counts.
    const found = await this.prisma.registration.findMany({
      where: { conferenceId: dto.conferenceId, ...who },
      orderBy: { registeredAt: 'desc' },
      include: ATTENDEE,
    });
    return (
      found.find(({ status }) =>
        CHECKED_IN_ELIGIBLE_STATUSES.includes(status),
      ) ?? found[0]
    );
  }

  private async assertConferenceInOrganization(
    organizationId: string,
    conferenceId: string,
  ): Promise<void> {
    const conference = await this.prisma.conference.findFirst({
      where: { id: conferenceId, organizationId },
    });

    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }
  }
}
