import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';

import { assertNotOwnAbstract } from '../abstracts/own-abstract';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintViolation } from '../common/utils/prisma-errors.util';

import { ConflictOfInterestService } from './conflict-of-interest.service';
import { OPEN_ASSIGNMENT_STATUSES } from './open-assignment-statuses';

import { NOTIFICATION_EVENTS } from '../notifications/notification.events';

const DAY_MS = 86_400_000;

/** What a reviewer can be asked about without somebody choosing it by hand. */
const AWAITING_DECISION = [
  'SUBMITTED',
  'SCREENING',
  'UNDER_REVIEW',
  'RESUBMITTED',
] as const;

const ALREADY_ASSIGNED =
  'This reviewer is already assigned to this abstract.';

export interface ReviewerAbstractProjection {
  id: string;
  title: string;
  submissionType: string;
  status: string;
  submittedBy?: string;
}

export interface ReviewAssignmentProjection {
  id: string;
  status: string;
  dueDate: Date | null;
  assignedAt: Date;
  conferenceId: string;
  conferenceName: string;
  abstract: ReviewerAbstractProjection;
  review: unknown;
}

export interface DashboardCounts {
  assigned: number;
  completed: number;
  overdue: number;
}

@Injectable()
export class ReviewAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conflictOfInterest: ConflictOfInterestService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async assign(
    organizationId: string,
    conferenceId: string,
    abstractId: string,
    reviewerId: string,
    dueDate?: Date,
  ) {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    const abstract = await this.prisma.abstract.findFirst({
      where: {
        id: abstractId,
        conferenceId,
      },
    });

    if (!abstract) {
      throw new NotFoundException(
        'Abstract not found.',
      );
    }

    if (abstract.status === 'DRAFT' || abstract.status === 'WITHDRAWN') {
      throw new BadRequestException(
        'Only a submitted abstract can be reviewed.',
      );
    }

    await this.assertReviewsForConference(
      organizationId,
      conferenceId,
      reviewerId,
    );

    // A reviewer may be asked again once the author sent a new version.
    const earlier = await this.prisma.reviewAssignment.findFirst({
      where: {
        abstractId,
        reviewerId,
        OR: [
          { status: { in: [...OPEN_ASSIGNMENT_STATUSES] } },
          {
            status: 'COMPLETED',
            review: { submittedAt: { gte: abstract.submittedAt ?? new Date(0) } },
          },
        ],
      },
      select: { id: true },
    });
    if (earlier) {
      throw new ConflictException(ALREADY_ASSIGNED);
    }

    const conflict =
      await this.conflictOfInterest.check(
        reviewerId,
        abstractId,
      );

    if (conflict.hasConflict) {
      throw new ConflictException(
        `Cannot assign this reviewer: ${conflict.reasons.join(' ')}`,
      );
    }

    const assignment = await this.prisma.reviewAssignment
      .create({
        data: {
          conferenceId,
          abstractId,
          reviewerId,
          dueDate,
          status: 'PENDING',
          conflictOfInterest: false,
        },
      })
      .catch(refuseSecondAssignment);

    await this.emitReviewAssigned(
      organizationId,
      conferenceId,
      reviewerId,
      abstract.title,
      assignment.id,
    );

    return assignment;
  }

  /**
   * Automatically distributes eligible abstracts as evenly as possible
   * across active reviewers.
   *
   * Existing assignments are preserved.
   * Reviewers with conflicts of interest are skipped.
   */
  async autoAssign(
    organizationId: string,
    conferenceId: string,
    reviewersPerAbstract: number = 1,
    dueDate?: Date,
    trackIds?: string[],
  ) {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    if (
      !Number.isInteger(reviewersPerAbstract) ||
      reviewersPerAbstract < 1 ||
      reviewersPerAbstract > 3
    ) {
      throw new ConflictException(
        'Reviewers per abstract must be between 1 and 3.',
      );
    }

    /*
     * Only active reviewers of this event: somebody may review for another
     * event of the organization and attend this one.
     */
    const reviewers =
      await this.prisma.reviewer.findMany({
        where: {
          organizationId,
          status: 'ACTIVE',
          conferences: { some: { conferenceId } },
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

    if (reviewers.length === 0) {
      throw new NotFoundException(
        'This event has no active reviewers yet. Add reviewers first.',
      );
    }

    // Nobody is asked about work that is unfinished, withdrawn or decided.
    const abstracts =
      await this.prisma.abstract.findMany({
        where: {
          conferenceId,
          trackId: trackIds && { in: trackIds },
          status: { in: [...AWAITING_DECISION] },
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

    if (abstracts.length === 0) {
      return {
        assigned: 0,
        skipped: 0,
        reviewersAvailable: reviewers.length,
        abstractsProcessed: 0,
        message:
          'No eligible abstracts found for review assignment.',
      };
    }

    const everyAssignment = await this.prisma.reviewAssignment.findMany({
      where: { conferenceId },
      select: { abstractId: true, reviewerId: true, status: true },
    });
    // Somebody who declined an abstract is not asked about it again.
    const existingPairs = new Set(
      everyAssignment.map(
        ({ abstractId, reviewerId }) => `${abstractId}:${reviewerId}`,
      ),
    );
    const existingAssignments = everyAssignment.filter(
      ({ status }) => status !== 'CANCELLED' && status !== 'DECLINED',
    );
    const conflictBetween = await this.conflictOfInterest.load(
      reviewers.map(({ id }) => id),
      abstracts.map(({ id }) => id),
    );

    /*
     * Reviewer workload.
     *
     * Lower load = higher priority for the next assignment.
     */
    const reviewerLoad =
      new Map<string, number>();

    for (const reviewer of reviewers) {
      reviewerLoad.set(
        reviewer.id,
        0,
      );
    }

    for (const assignment of existingAssignments) {
      const currentLoad =
        reviewerLoad.get(
          assignment.reviewerId,
        ) ?? 0;

      reviewerLoad.set(
        assignment.reviewerId,
        currentLoad + 1,
      );
    }

    let assigned = 0;
    let skipped = 0;

    for (const abstract of abstracts) {
      /*
       * Find reviewers already assigned to this abstract.
       */
      const currentAssignments =
        existingAssignments.filter(
          (assignment) =>
            assignment.abstractId ===
            abstract.id,
        );

      const currentReviewerIds =
        new Set(
          currentAssignments.map(
            (assignment) =>
              assignment.reviewerId,
          ),
        );

      /*
       * If the abstract already has enough reviewers,
       * do nothing.
       */
      const remainingSlots =
        reviewersPerAbstract -
        currentReviewerIds.size;

      if (remainingSlots <= 0) {
        skipped += 1;
        continue;
      }

      /*
       * Find eligible reviewers.
       */
      const candidates: Array<{
        reviewerId: string;
        load: number;
      }> = [];

      for (const reviewer of reviewers) {
        const pairKey =
          `${abstract.id}:${reviewer.id}`;

        if (existingPairs.has(pairKey)) {
          continue;
        }

        if (conflictBetween(reviewer.id, abstract.id).hasConflict) {
          continue;
        }

        candidates.push({
          reviewerId: reviewer.id,
          load:
            reviewerLoad.get(
              reviewer.id,
            ) ?? 0,
        });
      }

      /*
       * Lowest workload first.
       *
       * If two reviewers have the same workload,
       * use reviewer ID as deterministic tie-breaker.
       */
      candidates.sort((a, b) => {
        if (a.load !== b.load) {
          return a.load - b.load;
        }

        return a.reviewerId.localeCompare(
          b.reviewerId,
        );
      });

      const selectedReviewers =
        candidates.slice(
          0,
          remainingSlots,
        );

      /*
       * No reviewer available because of conflicts
       * or capacity.
       */
      if (
        selectedReviewers.length === 0
      ) {
        skipped += 1;
        continue;
      }

      for (const candidate of selectedReviewers) {
        const assignment = await this.prisma.reviewAssignment
          .create({
            data: {
              conferenceId,
              abstractId: abstract.id,
              reviewerId: candidate.reviewerId,
              dueDate,
              status: 'PENDING',
              conflictOfInterest: false,
            },
          })
          .catch(ignoreSecondAssignment);
        if (!assignment) {
          continue;
        }

        /*
         * Keep local state updated so later abstracts
         * see the new workload and assignment.
         */
        existingPairs.add(
          `${abstract.id}:${candidate.reviewerId}`,
        );

        reviewerLoad.set(
          candidate.reviewerId,
          (reviewerLoad.get(
            candidate.reviewerId,
          ) ?? 0) + 1,
        );

        assigned += 1;

        /*
         * Same notification event as manual assignment.
         */
        await this.emitReviewAssigned(
          organizationId,
          conferenceId,
          candidate.reviewerId,
          abstract.title,
          assignment.id,
        );
      }
    }

    return {
      assigned,
      skipped,
      reviewersAvailable:
        reviewers.length,
      abstractsProcessed:
        abstracts.length,
    };
  }

  /**
   * Cancels the old assignment and creates a fresh one,
   * keeping a pointer back for audit history (REV-002).
   */
  async reassign(
    organizationId: string,
    assignmentId: string,
    newReviewerId: string,
    dueDate?: Date,
  ) {
    const oldAssignment =
      await this.prisma.reviewAssignment.findFirst({
        where: {
          id: assignmentId,
        },
      });

    if (!oldAssignment) {
      throw new NotFoundException(
        'Review assignment not found.',
      );
    }

    await this.assertConferenceInOrganization(
      organizationId,
      oldAssignment.conferenceId,
    );

    await this.assertReviewsForConference(
      organizationId,
      oldAssignment.conferenceId,
      newReviewerId,
    );

    const conflict =
      await this.conflictOfInterest.check(
        newReviewerId,
        oldAssignment.abstractId,
      );

    if (conflict.hasConflict) {
      throw new ConflictException(
        `Cannot assign this reviewer: ${conflict.reasons.join(' ')}`,
      );
    }

    const newAssignment = await this.prisma
      .$transaction(async (tx) => {
        const { count } = await tx.reviewAssignment.updateMany({
          where: {
            id: assignmentId,
            status: { in: [...OPEN_ASSIGNMENT_STATUSES] },
          },
          data: { status: 'CANCELLED' },
        });
        if (count === 0) {
          throw new ConflictException(
            'This review is finished or cancelled, so it cannot be given to somebody else.',
          );
        }
        return tx.reviewAssignment.create({
          data: {
            conferenceId: oldAssignment.conferenceId,
            abstractId: oldAssignment.abstractId,
            reviewerId: newReviewerId,
            dueDate,
            status: 'PENDING',
            conflictOfInterest: false,
            reassignedFromId: assignmentId,
          },
        });
      })
      .catch(refuseSecondAssignment);

    const abstract =
      await this.prisma.abstract.findUnique({
        where: {
          id: oldAssignment.abstractId,
        },
        select: {
          title: true,
        },
      });

    if (abstract) {
      await this.emitReviewAssigned(
        organizationId,
        oldAssignment.conferenceId,
        newReviewerId,
        abstract.title,
        newAssignment.id,
      );
    }

    return newAssignment;
  }

  /**
   * §20 trigger: "Review assigned".
   *
   * No-ops silently if the reviewer has since been removed.
   */
  private async emitReviewAssigned(
    organizationId: string,
    conferenceId: string,
    reviewerId: string,
    abstractTitle: string,
    assignmentId: string,
  ): Promise<void> {
    const reviewer =
      await this.prisma.reviewer.findUnique({
        where: {
          id: reviewerId,
        },
        select: {
          userId: true,
        },
      });

    if (!reviewer) {
      return;
    }

    this.eventEmitter.emit(
      NOTIFICATION_EVENTS.REVIEW_ASSIGNED,
      {
        organizationId,
        conferenceId,
        userId: reviewer.userId,
        templateData: {
          abstractTitle,
        },
        entityType: 'reviewAssignment',
        entityId: assignmentId,
      },
    );
  }

  /**
   * REV-004:
   *
   * The query never selects Author/AbstractAuthor.
   *
   * For OPEN review mode, submittedBy is exposed.
   * Otherwise even submittedBy is removed.
   *
   * A User can be a Reviewer in more than one organization.
   *
   * Reviewer-facing "mine" therefore means all reviewer rows
   * belonging to the current user.
   */
  async findMineByUserId(
    userId: string,
  ): Promise<ReviewAssignmentProjection[]> {
    const reviewers =
      await this.prisma.reviewer.findMany({
        where: {
          userId,
        },
        select: {
          id: true,
        },
      });

    if (reviewers.length === 0) {
      return [];
    }

    const assignments =
      await this.prisma.reviewAssignment.findMany({
        where: {
          reviewerId: {
            in: reviewers.map(
              (reviewer) =>
                reviewer.id,
            ),
          },
        },
        include: {
          review: true,
          abstract: {
            include: {
              conference: {
                include: {
                  settings: true,
                },
              },
            },
          },
        },
      });

    return assignments.map(
      (assignment) =>
        this.toProjection(assignment),
    );
  }

  async declineByUserId(userId: string, assignmentId: string): Promise<void> {
    await this.answer(userId, assignmentId, { status: 'DECLINED' });
  }

  async declareConflictByUserId(
    userId: string,
    assignmentId: string,
  ): Promise<void> {
    await this.answer(userId, assignmentId, {
      status: 'CANCELLED',
      conflictOfInterest: true,
    });
  }

  /** Only while the review is open: a submitted one stays as it is. */
  private async answer(
    userId: string,
    assignmentId: string,
    data: { status: 'DECLINED' | 'CANCELLED'; conflictOfInterest?: boolean },
  ): Promise<void> {
    const mine = { id: assignmentId, reviewer: { userId } };
    const { count } = await this.prisma.reviewAssignment.updateMany({
      where: { ...mine, status: { in: [...OPEN_ASSIGNMENT_STATUSES] } },
      data,
    });
    if (count > 0) {
      return;
    }
    if (await this.prisma.reviewAssignment.findFirst({ where: mine })) {
      throw new ConflictException('This review is already closed.');
    }
    throw new ForbiddenException('This assignment does not belong to you.');
  }

  private toProjection(assignment: {
    id: string;
    status: string;
    dueDate: Date | null;
    assignedAt: Date;
    review: unknown;
    abstract: {
      id: string;
      title: string;
      submissionType: string;
      status: string;
      submittedBy: string;
      conferenceId: string;
      conference: {
        name: string;
        settings: {
          reviewMode: string;
        } | null;
      };
    };
  }): ReviewAssignmentProjection {
    const isOpenReview =
      assignment.abstract.conference.settings
        ?.reviewMode === 'OPEN';

    const abstract: ReviewerAbstractProjection =
      {
        id: assignment.abstract.id,
        title: assignment.abstract.title,
        submissionType:
          assignment.abstract
            .submissionType,
        status:
          assignment.abstract.status,

        ...(isOpenReview && {
          submittedBy:
            assignment.abstract
              .submittedBy,
        }),
      };

    return {
      id: assignment.id,
      status: assignment.status,
      dueDate: assignment.dueDate,
      assignedAt: assignment.assignedAt,
      conferenceId: assignment.abstract.conferenceId,
      conferenceName: assignment.abstract.conference.name,
      abstract,
      review: assignment.review,
    };
  }

  async dashboard(
    organizationId: string,
    conferenceId: string,
    trackIds?: string[],
  ): Promise<DashboardCounts> {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    const where = {
      conferenceId,
      abstract: trackIds && { trackId: { in: trackIds } },
    };

    const [
      assigned,
      completed,
      overdue,
    ] = await Promise.all([
      this.prisma.reviewAssignment.count({
        where: { ...where, status: { notIn: ['CANCELLED', 'DECLINED'] } },
      }),

      this.prisma.reviewAssignment.count({
        where: {
          ...where,
          status: 'COMPLETED',
        },
      }),

      this.prisma.reviewAssignment.count({
        where: {
          ...where,
          status: 'OVERDUE',
        },
      }),
    ]);

    return {
      assigned,
      completed,
      overdue,
    };
  }

  /**
   * Organizer-facing:
   * every assignment for the abstract with its
   * submitted review, if any.
   */
  async findReviewsForAbstract(
    organizationId: string,
    conferenceId: string,
    abstractId: string,
    userId: string,
  ) {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );
    // Reviewers were promised that authors do not learn who they are.
    await assertNotOwnAbstract(
      this.prisma,
      userId,
      abstractId,
      'You are an author of this abstract, so its reviews are hidden from you.',
    );

const assignments =
  await this.prisma.reviewAssignment.findMany({
    where: {
      conferenceId,
      abstractId,
    },
    include: {
      review: true,
      reviewer: true,
    },
  });

const userIds = assignments
  .map((assignment) => assignment.reviewer.userId)
  .filter(Boolean);

const users = await this.prisma.user.findMany({
  where: {
    id: {
      in: userIds,
    },
  },
  select: {
    id: true,
    firstName: true,
    lastName: true,
    email: true,
  },
});

const usersById = new Map(
  users.map((user) => [user.id, user]),
);

return assignments.map((assignment) => ({
  ...assignment,
  reviewer: {
    ...assignment.reviewer,
    user:
      usersById.get(
        assignment.reviewer.userId,
      ) ?? null,
  },
}));
  }

  private async assertReviewsForConference(
    organizationId: string,
    conferenceId: string,
    reviewerId: string,
  ): Promise<void> {
    const reviewer = await this.prisma.reviewer.findFirst({
      where: {
        id: reviewerId,
        organizationId,
        status: 'ACTIVE',
        conferences: { some: { conferenceId } },
      },
      select: { id: true },
    });

    if (!reviewer) {
      throw new NotFoundException(
        'This person is not a reviewer for this event.',
      );
    }
  }

  /**
   * Preview conflict check.
   */
  async checkConflict(
    organizationId: string,
    conferenceId: string,
    reviewerId: string,
    abstractId: string,
  ) {
    await this.assertConferenceInOrganization(
      organizationId,
      conferenceId,
    );

    await this.assertReviewsForConference(
      organizationId,
      conferenceId,
      reviewerId,
    );

    const abstract = await this.prisma.abstract.findFirst({
      where: {
        id: abstractId,
        conferenceId,
      },
      select: { id: true },
    });

    if (!abstract) {
      throw new NotFoundException(
        'Abstract not found.',
      );
    }

    return this.conflictOfInterest.check(
      reviewerId,
      abstractId,
    );
  }

  /**
   * REV-007:
   *
   * Moves PENDING/IN_PROGRESS assignments to OVERDUE
   * when their due date has passed. A due date is stored as the start of
   * that day, and the whole day belongs to the reviewer.
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async markOverdue(): Promise<{
    count: number;
  }> {
    return this.prisma.reviewAssignment.updateMany({
      where: {
        status: {
          in: [
            'PENDING',
            'IN_PROGRESS',
          ],
        },
        dueDate: {
          lt: new Date(Date.now() - DAY_MS),
        },
      },
      data: {
        status: 'OVERDUE',
      },
    });
  }

  private async assertConferenceInOrganization(
    organizationId: string,
    conferenceId: string,
  ): Promise<void> {
    const conference =
      await this.prisma.conference.findFirst({
        where: {
          id: conferenceId,
          organizationId,
        },
      });

    if (!conference) {
      throw new NotFoundException(
        'Conference not found.',
      );
    }
  }
}

/** The index on open assignments refused it: somebody was quicker. */
function refuseSecondAssignment(error: unknown): never {
  throw isUniqueConstraintViolation(error)
    ? new ConflictException(ALREADY_ASSIGNED)
    : error;
}

function ignoreSecondAssignment(error: unknown): null {
  if (isUniqueConstraintViolation(error)) {
    return null;
  }
  throw error;
}
