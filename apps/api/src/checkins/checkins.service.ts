import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RegistrationStatus } from '@operant-event/database';
import { PrismaService } from '../common/prisma/prisma.service';
import { REGISTRATION_SUMMARY } from '../common/prisma/registration-summary';
import type { CheckinDto } from './dto/checkin.dto';

const CHECKED_IN_ELIGIBLE_STATUSES = ['CONFIRMED', 'CHECKED_IN'];

const ATTENDEE = {
  user: { select: { firstName: true, lastName: true, email: true } },
  registrationType: { select: { category: { select: { name: true } } } },
} as const;

/** People at the door type without minding capitals or spaces. */
const typedAs = (text: string) => ({
  equals: text.trim(),
  mode: 'insensitive' as const,
});

const isSameText = (stored: string, typed: string): boolean =>
  stored.toLowerCase() === typed.trim().toLowerCase();

function assertMayEnter(status: RegistrationStatus): void {
  if (!CHECKED_IN_ELIGIBLE_STATUSES.includes(status)) {
    throw new BadRequestException(
      `This registration is ${status} and cannot be checked in.`,
    );
  }
}

@Injectable()
export class CheckinsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve, validate and record a check-in atomically. */
  async checkin(organizationId: string, dto: CheckinDto) {
    await this.assertConferenceInOrganization(organizationId, dto.conferenceId);

    await this.assertSessionInConference(dto.conferenceId, dto.sessionId);

    const registration = await this.resolveRegistration(dto);

    if (!registration) {
      throw new NotFoundException('No matching registration found.');
    }

    assertMayEnter(registration.status);

    // So that staff can see whose ticket they scanned.
    const attendee = {
      name: `${registration.user.firstName} ${registration.user.lastName}`.trim(),
      registrationNumber: registration.registrationNumber,
      category: registration.registrationType.category.name,
    };

    return this.prisma.$transaction(async (tx) => {
      // Serialize scans for this registration, including concurrent scans.
      const [{ status }] = await tx.$queryRaw<
        Array<{ status: RegistrationStatus }>
      >`
        SELECT "status"
        FROM "registrations"
        WHERE "id" = ${registration.id}
        FOR UPDATE
      `;
      // It may have been refunded between looking it up and getting here.
      assertMayEnter(status);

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

      if (status !== 'CHECKED_IN') {
        await tx.registration.update({
          where: { id: registration.id },
          data: { status: 'CHECKED_IN' },
        });
      }

      return { checkin, reused: false as const, attendee };
    });
  }

  async findAllForConference(organizationId: string, conferenceId: string) {
    await this.assertConferenceInOrganization(organizationId, conferenceId);

    return this.prisma.checkin.findMany({
      where: { conferenceId },
      orderBy: { checkedInAt: 'desc' },
      include: { registration: REGISTRATION_SUMMARY },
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
        ? { registrationNumber: typedAs(dto.registrationNumber) }
        : dto.email
          ? { user: { email: typedAs(dto.email) } }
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
    // The database reads _ and % in typed text as wildcards, so check its answer.
    const matching = found.filter(
      ({ registrationNumber, user }) =>
        dto.qrCode ||
        (dto.registrationNumber
          ? isSameText(registrationNumber, dto.registrationNumber)
          : isSameText(user.email, dto.email!)),
    );
    return (
      matching.find(({ status }) =>
        CHECKED_IN_ELIGIBLE_STATUSES.includes(status),
      ) ?? matching[0]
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
