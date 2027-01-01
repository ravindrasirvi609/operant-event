import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  hasFreeSeat,
  nextBusinessNumber,
  type ConferenceSetting,
  type ConferenceStatus,
  type Prisma,
} from '@operant-event/database';
import { PrismaService } from '../common/prisma/prisma.service';
import { PAGE_SIZE, pageWindow } from '../common/pagination/page';
import type { ListRegistrationsDto } from './dto/list-registrations.dto';
import { resolveEffectivePricingWindow } from './pricing.util';

const TYPE_NAMES = {
  select: { name: true, category: { select: { name: true } } },
} as const;
const NON_ACTIVE_STATUSES = ['CANCELLED', 'REFUNDED'] as const;
const REGISTRABLE_STATUSES: ConferenceStatus[] = [
  'OPEN',
  'REVIEW',
  'REGISTRATION',
  'ONGOING',
];

@Injectable()
export class RegistrationsService {
  constructor(private readonly prisma: PrismaService) {}

  async register(
    conferenceId: string,
    userId: string,
    categoryId: string,
  ) {
    const category = await this.prisma.registrationCategory.findFirst({
      where: { id: categoryId, conferenceId },
      include: {
        types: true,
        conference: { include: { organization: true, settings: true } },
      },
    });

    if (!category) {
      throw new NotFoundException('Registration category not found.');
    }

    // Reuse an existing active registration for this user and category.
    // This prevents a new REG number every time Register is clicked.
    const existingRegistration = await this.findActive(
      this.prisma,
      conferenceId,
      userId,
      categoryId,
    );

    if (existingRegistration) {
      return existingRegistration;
    }

    this.assertRegistrationOpen(category.conference);

    const effective = resolveEffectivePricingWindow(
      category.types.map((type) => ({
        id: type.id,
        price: Number(type.price),
        startDate: type.startDate,
        endDate: type.endDate,
      })),
      new Date(),
    );

    if (!effective) {
      throw new BadRequestException(
        'No pricing window is currently active for this category.',
      );
    }

    const registrationType = category.types.find(
      (type) => type.id === effective.id,
    );

    if (!registrationType) {
      throw new BadRequestException(
        'No pricing window is currently active for this category.',
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        const free = await hasFreeSeat(tx, registrationType.id);

        // Recheck now that the lock is held: a double click sends two
        // requests, and the first one may have just finished.
        const existing = await this.findActive(
          tx,
          conferenceId,
          userId,
          categoryId,
        );
        if (existing) {
          return existing;
        }

        if (!free) {
          throw new ConflictException(
            'This registration category is at capacity.',
          );
        }

        return tx.registration.create({
          data: {
            conferenceId,
            registrationNumber: await nextBusinessNumber(
              tx,
              'REG',
              conferenceId,
            ),
            userId,
            registrationTypeId: registrationType.id,
            status: 'PENDING',
            totalAmount: registrationType.price,
            currency: registrationType.currency,
          },
        });
      },
      // Registrations for one category queue up behind each other.
      { maxWait: 10_000, timeout: 10_000 },
    );
  }

  private findActive(
    client: Pick<Prisma.TransactionClient, 'registration'>,
    conferenceId: string,
    userId: string,
    categoryId: string,
  ) {
    return client.registration.findFirst({
      where: {
        conferenceId,
        userId,
        status: { notIn: [...NON_ACTIVE_STATUSES] },
        registrationType: { is: { categoryId } },
      },
      orderBy: { registeredAt: 'desc' },
    });
  }

  private assertRegistrationOpen(conference: {
    status: ConferenceStatus;
    organization: { status: string };
    settings: Pick<
      ConferenceSetting,
      'registrationEnabled' | 'registrationStartDate' | 'registrationEndDate'
    > | null;
  }): void {
    const { settings } = conference;
    if (
      conference.organization.status !== 'ACTIVE' ||
      !REGISTRABLE_STATUSES.includes(conference.status) ||
      !settings?.registrationEnabled
    ) {
      throw new BadRequestException(
        'Registration is not open for this conference.',
      );
    }
    const now = new Date();
    if (settings.registrationStartDate && now < settings.registrationStartDate) {
      throw new BadRequestException('Registration has not opened yet.');
    }
    if (settings.registrationEndDate && now > settings.registrationEndDate) {
      throw new BadRequestException('Registration has closed.');
    }
  }

  async findOwned(userId: string, registrationId: string) {
    const registration = await this.prisma.registration.findFirst({
      where: { id: registrationId, userId },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found.');
    }

    return registration;
  }

  /** Everything the person registered for, in any organization. */
  findMine(userId: string) {
    return this.prisma.registration.findMany({
      where: { userId },
      orderBy: { registeredAt: 'desc' },
      omit: { qrCode: true },
      include: {
        conference: { select: { id: true, name: true, startDate: true } },
        registrationType: TYPE_NAMES,
      },
    });
  }

  async findAllForOrganizer(
    organizationId: string,
    conferenceId: string,
    query: ListRegistrationsDto,
  ) {
    const conference = await this.prisma.conference.findFirst({
      where: { id: conferenceId, organizationId },
      select: { id: true },
    });
    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }

    // Every word has to match something, so "asha rao" finds Asha Rao.
    const words = query.search?.split(/\s+/).filter(Boolean) ?? [];
    const where: Prisma.RegistrationWhereInput = {
      conferenceId,
      status: query.status,
      AND: words.map((word) => {
        const contains = { contains: word, mode: 'insensitive' as const };
        return {
          OR: [
            { registrationNumber: contains },
            { user: { firstName: contains } },
            { user: { lastName: contains } },
            { user: { email: contains } },
          ],
        };
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.registration.findMany({
        where,
        orderBy: [{ registeredAt: 'desc' }, { id: 'desc' }],
        omit: { qrCode: true },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          registrationType: TYPE_NAMES,
        },
        ...pageWindow(query),
      }),
      this.prisma.registration.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: PAGE_SIZE };
  }
}
