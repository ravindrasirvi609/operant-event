import { Injectable, NotFoundException } from '@nestjs/common';
import type { Organization, Prisma } from '@operant-event/database';
import {
  PAGE_SIZE,
  pageWindow,
  type PageQueryDto,
} from '../common/pagination/page';
import { PrismaService } from '../common/prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { resolveEffectivePricingWindow } from '../registrations/pricing.util';
import {
  abstractsClosedReason,
  PUBLIC_CONFERENCE,
  registrationClosedReason,
} from './public-conference';

const DAY = 86_400_000;

const EVENT_SUMMARY = {
  name: true,
  slug: true,
  startDate: true,
  endDate: true,
  timezone: true,
  city: true,
  country: true,
} as const;

/** What a visitor without an account sees. Every field is chosen: add with care. */
@Injectable()
export class PublicEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
  ) {}

  async findOrganization(organizationSlug: string) {
    const organization = await this.activeOrganization(organizationSlug);
    const events = await this.prisma.conference.findMany({
      where: { organizationId: organization.id, ...PUBLIC_CONFERENCE },
      orderBy: { startDate: 'desc' },
      select: EVENT_SUMMARY,
    });
    return { organization: toPublicOrganization(organization), events };
  }

  /** Published events of every active organization: the next ones, soonest first, or those that are over, latest first. */
  async findEvents(
    query: PageQueryDto & { search?: string; when: 'upcoming' | 'past' },
  ) {
    const now = new Date();
    const past = query.when === 'past';
    // End dates are stored as midnight; the last day itself still counts.
    const dayAgo = new Date(now.getTime() - DAY);
    // Every word has to match something, so "cardio pune" finds a cardiology event in Pune.
    const words = query.search?.split(/\s+/).filter(Boolean) ?? [];
    const where: Prisma.ConferenceWhereInput = {
      ...PUBLIC_CONFERENCE,
      endDate: past ? { lt: dayAgo } : { gte: dayAgo },
      AND: words.map((word) => {
        const contains = { contains: word, mode: 'insensitive' as const };
        return {
          OR: [
            { name: contains },
            { shortName: contains },
            { city: contains },
            { organization: { name: contains } },
          ],
        };
      }),
    };
    const [conferences, total] = await Promise.all([
      this.prisma.conference.findMany({
        where,
        orderBy: [{ startDate: past ? 'desc' : 'asc' }, { id: 'asc' }],
        select: {
          ...EVENT_SUMMARY,
          id: true,
          venueName: true,
          status: true,
          settings: true,
          organization: true,
        },
        ...pageWindow(query),
      }),
      this.prisma.conference.count({ where }),
    ]);
    const items = conferences.map(
      ({ status, settings, organization, ...event }) => {
        const rules = { status, settings, organization };
        return {
          ...event,
          organization: toPublicOrganization(organization),
          registrationOpen: registrationClosedReason(rules, now) === null,
          abstractsOpen: abstractsClosedReason(rules, now) === null,
        };
      },
    );
    return { items, total, page: query.page, pageSize: PAGE_SIZE };
  }

  async findEvent(organizationSlug: string, eventSlug: string) {
    const organization = await this.activeOrganization(organizationSlug);
    const conference = await this.prisma.conference.findFirst({
      where: {
        organizationId: organization.id,
        slug: eventSlug,
        ...PUBLIC_CONFERENCE,
      },
      select: {
        ...EVENT_SUMMARY,
        id: true,
        description: true,
        venueName: true,
        venueAddress: true,
        website: true,
        contactEmail: true,
        status: true,
        settings: true,
        registrationCategories: {
          orderBy: { name: 'asc' },
          include: { types: true },
        },
      },
    });
    if (!conference) {
      throw new NotFoundException('Event not found.');
    }

    const { settings, registrationCategories, status, ...event } = conference;
    const now = new Date();
    const rules = { status, settings, organization };
    return {
      organization: toPublicOrganization(organization),
      event,
      abstracts: {
        isOpen: abstractsClosedReason(rules, now) === null,
        closesAt: settings?.abstractEndDate ?? null,
      },
      registration: {
        isOpen: registrationClosedReason(rules, now) === null,
        closesAt: settings?.registrationEndDate ?? null,
        categories: registrationCategories.flatMap(
          ({ name, description, types }) => {
            const current = resolveEffectivePricingWindow(
              types.map((type) => ({ ...type, price: Number(type.price) })),
              now,
            );
            const type = types.find(({ id }) => id === current?.id);
            return type
              ? [
                  {
                    name,
                    description,
                    price: type.price,
                    currency: type.currency,
                  },
                ]
              : [];
          },
        ),
      },
    };
  }

  async findLogo(organizationSlug: string) {
    const { id, logoFileId } = await this.activeOrganization(organizationSlug);
    if (!logoFileId) {
      throw new NotFoundException('Logo not found.');
    }
    return this.files.downloadForOrganization(id, logoFileId);
  }

  private async activeOrganization(slug: string): Promise<Organization> {
    const organization = await this.prisma.organization.findFirst({
      where: { slug, status: 'ACTIVE' },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }
    return organization;
  }
}

function toPublicOrganization(organization: Organization) {
  const { name, slug, website, brandColor, logoFileId } = organization;
  return { name, slug, website, brandColor, hasLogo: logoFileId !== null };
}
