import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { assertNotOwnAbstract } from '../abstracts/own-abstract';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  NOTIFICATION_EVENTS,
  type NotificationEventName,
} from '../notifications/notification.events';
import type { RecordDecisionDto } from './dto/record-decision.dto';
import type { RequestRevisionDto } from './dto/request-revision.dto';

/** Every decision is told to the author. */
const DECISION_EVENTS: Record<
  RecordDecisionDto['decision'],
  NotificationEventName
> = {
  ACCEPTED: NOTIFICATION_EVENTS.ABSTRACT_ACCEPTED,
  REJECTED: NOTIFICATION_EVENTS.ABSTRACT_REJECTED,
  WAITLISTED: NOTIFICATION_EVENTS.ABSTRACT_WAITLISTED,
  REVISION_REQUIRED: NOTIFICATION_EVENTS.ABSTRACT_REVISION_REQUIRED,
};

const OWN_ABSTRACT =
  'You are an author of this abstract. Somebody else on the team has to decide on it.';

@Injectable()
export class DecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Always a human action taken verbatim — never derived from any Review's
   * recommendation, even when every reviewer agrees. §12: "Final decisions
   * must remain separate from individual reviewer recommendations."
   */
  async recordDecision(
    organizationId: string,
    abstractId: string,
    decidedBy: string,
    dto: RecordDecisionDto,
  ) {
    const abstract = await this.findDecidable(
      organizationId,
      abstractId,
      dto.decision,
    );
    await assertNotOwnAbstract(
      this.prisma,
      decidedBy,
      abstractId,
      OWN_ABSTRACT,
    );

    const [, decision] = await this.prisma.$transaction([
      this.closeRevisionRequests(abstractId),
      this.prisma.abstractDecision.create({
        data: {
          abstractId,
          decision: dto.decision,
          reason: dto.reason,
          decidedBy,
          effectiveVersionId: abstract.currentVersionId,
        },
      }),
      this.prisma.abstract.update({
        where: { id: abstractId },
        data: { status: dto.decision },
      }),
    ]);

    this.eventEmitter.emit(DECISION_EVENTS[dto.decision], {
      organizationId,
      conferenceId: abstract.conferenceId,
      userId: abstract.submittedBy,
      // An acceptance does not pass the reason on; the other messages do.
      templateData: {
        abstractTitle: abstract.title,
        ...(dto.decision !== 'ACCEPTED' && { reason: dto.reason ?? '' }),
      },
      entityType: 'abstract',
      entityId: abstractId,
    });

    return decision;
  }

  async requestRevision(
    organizationId: string,
    abstractId: string,
    requestedBy: string,
    dto: RequestRevisionDto,
  ) {
    const abstract = await this.findDecidable(
      organizationId,
      abstractId,
      'REVISION_REQUIRED',
    );
    await assertNotOwnAbstract(
      this.prisma,
      requestedBy,
      abstractId,
      OWN_ABSTRACT,
    );

    const dueDate = dto.dueDate ? new Date(dto.dueDate) : undefined;
    const [, revisionRequest] = await this.prisma.$transaction([
      this.closeRevisionRequests(abstractId),
      this.prisma.abstractRevisionRequest.create({
        data: { abstractId, requestedBy, reason: dto.reason, dueDate },
      }),
      this.prisma.abstract.update({
        where: { id: abstractId },
        data: { status: 'REVISION_REQUIRED' },
      }),
    ]);

    this.eventEmitter.emit(NOTIFICATION_EVENTS.ABSTRACT_REVISION_REQUIRED, {
      organizationId,
      conferenceId: abstract.conferenceId,
      userId: abstract.submittedBy,
      templateData: {
        abstractTitle: abstract.title,
        // Part of the reason, so that an organization's own wording of this
        // message shows it too.
        reason: dueDate
          ? `${dto.reason}\n\nPlease send your changes by ${formatDay(dueDate)}.`
          : dto.reason,
      },
      entityType: 'abstract',
      entityId: abstractId,
    });

    return revisionRequest;
  }

  /** Only the latest request, and its due date, counts. */
  private closeRevisionRequests(abstractId: string) {
    return this.prisma.abstractRevisionRequest.updateMany({
      where: { abstractId, resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
  }

  private async findDecidable(
    organizationId: string,
    abstractId: string,
    decision: RecordDecisionDto['decision'],
  ) {
    const abstract = await this.prisma.abstract.findFirst({
      where: { id: abstractId, conference: { organizationId } },
      include: { _count: { select: { presentationAssignments: true } } },
    });
    if (!abstract) {
      throw new NotFoundException('Abstract not found.');
    }
    if (abstract.status === 'DRAFT' || abstract.status === 'WITHDRAWN') {
      throw new BadRequestException(
        abstract.status === 'DRAFT'
          ? 'This abstract has not been submitted yet.'
          : 'This abstract was withdrawn by its author.',
      );
    }
    if (decision !== 'ACCEPTED' && abstract._count.presentationAssignments) {
      throw new ConflictException(
        'This abstract is in the programme. Remove it from its session first.',
      );
    }
    return abstract;
  }
}

const formatDay = (day: Date): string =>
  day.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
