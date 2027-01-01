import { Injectable, NotFoundException } from '@nestjs/common';
import type { Organization } from '@operant-event/database';
import { PrismaService } from '../common/prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { resolveEffectivePricingWindow } from '../registrations/pricing.util';
import {
  abstractsClosedReason,
  PUBLIC_CONFERENCE,
  registrationClosedReason,
} from './public-conference';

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
