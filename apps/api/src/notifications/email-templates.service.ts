import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  defaultEmailTemplate,
  eventVariables,
  isNotificationEvent,
  NOTIFICATION_EVENT_NAMES,
} from './default-email-templates';
import type { SaveEmailTemplateDto } from './dto/save-email-template.dto';
import type { UpdateEmailTemplateDto } from './dto/update-email-template.dto';
import { templateVariables } from './template-renderer.service';

@Injectable()
export class EmailTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The conference's own text, else the organization's, else the built-in one.
   * `null` only for an event this application does not know.
   */
  async resolve(
    organizationId: string,
    conferenceId: string | null,
    event: string,
  ): Promise<{ subject: string; body: string } | null> {
    if (conferenceId) {
      const specific = await this.prisma.emailTemplate.findFirst({
        where: { organizationId, conferenceId, event },
      });

      if (specific) {
        return specific;
      }
    }

    const saved = await this.prisma.emailTemplate.findFirst({
      where: { organizationId, conferenceId: null, event },
    });

    return (
      saved ?? (isNotificationEvent(event) ? defaultEmailTemplate(event) : null)
    );
  }

  /** Saved texts, plus the built-in one (`id: null`) for every event without an organization-wide text. */
  async findAll(organizationId: string, conferenceId?: string) {
    const saved = await this.prisma.emailTemplate.findMany({
      where: conferenceId
        ? { organizationId, OR: [{ conferenceId }, { conferenceId: null }] }
        : { organizationId },
      orderBy: { event: 'asc' },
    });
    const customized = new Set(
      saved
        .filter((template) => template.conferenceId === null)
        .map(({ event }) => event),
    );
    const builtIn = NOTIFICATION_EVENT_NAMES.filter(
      (event) => !customized.has(event),
    ).map((event) => ({
      id: null,
      organizationId,
      conferenceId: null,
      event,
      ...defaultEmailTemplate(event),
    }));

    return [...saved, ...builtIn].map((template) => ({
      ...template,
      variables: isNotificationEvent(template.event)
        ? eventVariables(template.event)
        : [],
    }));
  }

  /** Replaces the organization-wide text for one event. */
  async saveForEvent(
    organizationId: string,
    event: string,
    { subject, body }: SaveEmailTemplateDto,
  ) {
    if (!isNotificationEvent(event)) {
      throw new NotFoundException('Email template not found.');
    }
    this.assertKnownVariables(event, subject, body);

    const existing = await this.prisma.emailTemplate.findFirst({
      where: { organizationId, conferenceId: null, event },
      select: { id: true },
    });

    return existing
      ? this.prisma.emailTemplate.update({
          where: { id: existing.id },
          data: { subject, body },
        })
      : this.prisma.emailTemplate.create({
          data: { organizationId, conferenceId: null, event, subject, body },
        });
  }

  async update(
    organizationId: string,
    templateId: string,
    dto: UpdateEmailTemplateDto,
  ) {
    const template = await this.prisma.emailTemplate.findFirst({
      where: { id: templateId, organizationId },
    });

    if (!template) {
      throw new NotFoundException('Email template not found.');
    }
    this.assertKnownVariables(template.event, dto.subject, dto.body);

    return this.prisma.emailTemplate.update({
      where: { id: templateId },
      data: {
        ...(dto.subject !== undefined && { subject: dto.subject }),
        ...(dto.body !== undefined && { body: dto.body }),
      },
    });
  }

  /** A variable the event does not provide would stop the email from being sent at all. */
  private assertKnownVariables(
    event: string,
    ...texts: (string | undefined)[]
  ): void {
    if (!isNotificationEvent(event)) {
      return;
    }
    const allowed = eventVariables(event);
    const unknown = templateVariables(texts.join('\n')).filter(
      (name) => !allowed.includes(name),
    );
    if (unknown.length > 0) {
      throw new BadRequestException(
        `This email cannot use ${unknown.join(', ')}. Available: ${allowed.join(', ')}.`,
      );
    }
  }
}
