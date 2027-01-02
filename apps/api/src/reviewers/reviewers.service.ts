import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import { findUserByEmail } from '../common/utils/find-user-by-email.util';
import type { AddReviewerDto } from './dto/add-reviewer.dto';
import type { UpdateReviewerProfileDto } from './dto/update-reviewer-profile.dto';

@Injectable()
export class ReviewersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lets somebody review for one event. They stay whatever they are at others. */
  async addToConference(
    organizationId: string,
    conferenceId: string,
    dto: AddReviewerDto,
  ) {
    await this.assertConferenceInOrganization(organizationId, conferenceId);
    const userId = await this.resolveUserId(organizationId, dto);

    const reviewer = await this.prisma.reviewer.upsert({
      where: { organizationId_userId: { organizationId, userId } },
      update: {},
      create: { organizationId, userId, status: 'ACTIVE' },
      include: { profile: true },
    });
    const { count } = await this.prisma.reviewerConference.createMany({
      data: { reviewerId: reviewer.id, conferenceId },
      skipDuplicates: true,
    });
    if (count === 0) {
      throw new ConflictException(
        'This person is already a reviewer for this event.',
      );
    }
    return reviewer;
  }

  /** Stops new work at this event. Reviews they already gave stay. */
  async removeFromConference(
    organizationId: string,
    conferenceId: string,
    reviewerId: string,
  ): Promise<void> {
    await this.assertConferenceInOrganization(organizationId, conferenceId);
    await this.assertReviewerInOrganization(organizationId, reviewerId);

    const open = await this.prisma.reviewAssignment.count({
      where: {
        reviewerId,
        conferenceId,
        status: { in: ['PENDING', 'IN_PROGRESS', 'OVERDUE'] },
      },
    });
    if (open > 0) {
      throw new ConflictException(
        `This person still has ${open} ${open === 1 ? 'abstract' : 'abstracts'} to review here. Reassign ${open === 1 ? 'it' : 'them'} first.`,
      );
    }
    await this.prisma.reviewerConference.deleteMany({
      where: { reviewerId, conferenceId },
    });
  }

  private async resolveUserId(
    organizationId: string,
    { userId, email = '' }: AddReviewerDto,
  ): Promise<string> {
    if (userId) {
      // One of the organization's reviewers, picked from its list.
      const reviewer = await this.prisma.reviewer.findUnique({
        where: { organizationId_userId: { organizationId, userId } },
        select: { id: true },
      });
      if (!reviewer) {
        throw new NotFoundException('Reviewer not found.');
      }
      return userId;
    }
    const user = await findUserByEmail(this.prisma, email);
    if (!user) {
      throw new NotFoundException(`No user found with email "${email}".`);
    }
    // Anyone can register with an address they don't own, and reviewers read
    // abstracts that are not public.
    if (!user.emailVerifiedAt) {
      throw new ConflictException(
        `The account "${email}" has not confirmed its email address yet.`,
      );
    }
    return user.id;
  }

  /** Everybody who reviews for the organization, or only for one event. */
  async findAll(organizationId: string, conferenceId?: string) {
    if (conferenceId !== undefined) {
      await this.assertConferenceInOrganization(organizationId, conferenceId);
    }
    const reviewers = await this.prisma.reviewer.findMany({
      where: {
        organizationId,
        ...(conferenceId !== undefined && {
          conferences: { some: { conferenceId } },
        }),
      },
      include: { profile: true },
      orderBy: { createdAt: 'asc' },
    });
    if (reviewers.length === 0) {
      return [];
    }

    const users = await this.prisma.user.findMany({
      where: { id: { in: reviewers.map(({ userId }) => userId) } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    const usersById = new Map(users.map((user) => [user.id, user]));
    return reviewers.map((reviewer) => ({
      ...reviewer,
      user: usersById.get(reviewer.userId) ?? null,
    }));
  }

  async updateProfile(
    organizationId: string,
    reviewerId: string,
    dto: UpdateReviewerProfileDto,
  ) {
    await this.assertReviewerInOrganization(organizationId, reviewerId);

    const data = {
      ...(dto.institution !== undefined && {
        institution: dto.institution,
      }),
      ...(dto.designation !== undefined && {
        designation: dto.designation,
      }),
      ...(dto.bio !== undefined && {
        bio: dto.bio,
      }),
      ...(dto.expertise !== undefined && {
        expertise: dto.expertise,
      }),
      ...(dto.keywords !== undefined && {
        keywords: dto.keywords,
      }),
    };

    return this.prisma.reviewerProfile.upsert({
      where: {
        reviewerId,
      },
      update: data,
      create: {
        reviewerId,
        ...data,
      },
    });
  }

  private async assertConferenceInOrganization(
    organizationId: string,
    conferenceId: string,
  ): Promise<void> {
    const conference = await this.prisma.conference.findFirst({
      where: { id: conferenceId, organizationId },
      select: { id: true },
    });
    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }
  }

  private async assertReviewerInOrganization(
    organizationId: string,
    reviewerId: string,
  ): Promise<void> {
    const reviewer = await this.prisma.reviewer.findFirst({
      where: {
        id: reviewerId,
        organizationId,
      },
    });

    if (!reviewer) {
      throw new NotFoundException('Reviewer not found.');
    }
  }
}
