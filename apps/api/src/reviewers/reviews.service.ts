import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { assertNotOwnAbstract } from '../abstracts/own-abstract';
import { PrismaService } from '../common/prisma/prisma.service';
import type { SubmitReviewDto } from './dto/submit-review.dto';
import { OPEN_ASSIGNMENT_STATUSES } from './open-assignment-statuses';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * A user can review for several organizations, so the assignment is found
   * through assignment -> reviewer -> userId.
   */
  async submitReviewByUserId(
    userId: string,
    assignmentId: string,
    dto: SubmitReviewDto,
  ) {
    const assignment = await this.prisma.reviewAssignment.findFirst({
      where: { id: assignmentId, reviewer: { userId } },
      include: { review: true },
    });
    if (!assignment) {
      throw new NotFoundException('Review assignment not found.');
    }
    if (assignment.status === 'DECLINED' || assignment.status === 'CANCELLED') {
      throw new BadRequestException(
        'A declined or cancelled review assignment cannot be reviewed.',
      );
    }
    if (assignment.review) {
      throw alreadyReviewed();
    }
    await assertNotOwnAbstract(
      this.prisma,
      userId,
      assignment.abstractId,
      'You are an author of this abstract. Declare a conflict of interest instead.',
    );

    return this.prisma.$transaction(async (tx) => {
      // Only one of two simultaneous submits finds the assignment open.
      const { count } = await tx.reviewAssignment.updateMany({
        where: {
          id: assignment.id,
          status: { in: [...OPEN_ASSIGNMENT_STATUSES] },
        },
        data: { status: 'COMPLETED' },
      });
      if (count === 0) {
        throw alreadyReviewed();
      }
      return tx.review.create({
        data: {
          assignmentId: assignment.id,
          overallScore: dto.overallScore,
          originalityScore: dto.originalityScore,
          methodologyScore: dto.methodologyScore,
          significanceScore: dto.significanceScore,
          presentationScore: dto.presentationScore,
          commentsToAuthor: dto.commentsToAuthor,
          privateComments: dto.privateComments,
          recommendation: dto.recommendation,
        },
      });
    });
  }
}

const alreadyReviewed = () =>
  new ConflictException(
    'A review has already been submitted for this assignment.',
  );
