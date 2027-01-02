import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { isSameEmail } from '../common/utils/same-email.util';

export interface ConflictCheckResult {
  hasConflict: boolean;
  reasons: string[];
}

export type ConflictCheck = (
  reviewerId: string,
  abstractId: string,
) => ConflictCheckResult;

/**
 * Automatic checks only cover what's actually derivable from data we have:
 * the reviewer wrote or submitted it, works where an author works, or
 * declared a conflict on an earlier assignment. "Prior collaboration" from
 * the original design notes would need a co-authorship/citation history
 * this system doesn't track yet.
 */
@Injectable()
export class ConflictOfInterestService {
  constructor(private readonly prisma: PrismaService) {}

  async check(
    reviewerId: string,
    abstractId: string,
  ): Promise<ConflictCheckResult> {
    const check = await this.load([reviewerId], [abstractId]);
    return check(reviewerId, abstractId);
  }

  /** Reads everything once, so that many pairs can be checked at no cost. */
  async load(
    reviewerIds: string[],
    abstractIds: string[],
  ): Promise<ConflictCheck> {
    const [reviewers, abstracts, declared] = await Promise.all([
      this.prisma.reviewer.findMany({
        where: { id: { in: reviewerIds } },
        select: {
          id: true,
          userId: true,
          profile: { select: { institution: true } },
        },
      }),
      this.prisma.abstract.findMany({
        where: { id: { in: abstractIds } },
        select: {
          id: true,
          submittedBy: true,
          authors: {
            select: { author: { select: { email: true, institution: true } } },
          },
        },
      }),
      this.prisma.reviewAssignment.findMany({
        where: {
          reviewerId: { in: reviewerIds },
          abstractId: { in: abstractIds },
          conflictOfInterest: true,
        },
        select: { reviewerId: true, abstractId: true },
      }),
    ]);
    const users = await this.prisma.user.findMany({
      where: { id: { in: reviewers.map(({ userId }) => userId) } },
      select: { id: true, email: true },
    });

    const reviewersById = new Map(reviewers.map((row) => [row.id, row]));
    const abstractsById = new Map(abstracts.map((row) => [row.id, row]));
    const emails = new Map(users.map(({ id, email }) => [id, email]));
    const declaredPairs = new Set(
      declared.map((row) => `${row.reviewerId}:${row.abstractId}`),
    );

    return (reviewerId, abstractId) => {
      const reviewer = reviewersById.get(reviewerId);
      if (!reviewer) {
        throw new NotFoundException('Reviewer not found.');
      }
      const abstract = abstractsById.get(abstractId);
      const authors = abstract?.authors.map(({ author }) => author) ?? [];
      const email = emails.get(reviewer.userId);
      const institution = plain(reviewer.profile?.institution);

      const reasons: string[] = [];
      if (
        abstract?.submittedBy === reviewer.userId ||
        authors.some((author) => isSameEmail(author.email, email))
      ) {
        reasons.push('Reviewer is an author of this abstract.');
      }
      if (
        institution &&
        authors.some((author) => plain(author.institution) === institution)
      ) {
        reasons.push(
          'Reviewer shares an institution with a co-author on this abstract.',
        );
      }
      if (declaredPairs.has(`${reviewerId}:${abstractId}`)) {
        reasons.push(
          'Reviewer declared a conflict of interest with this abstract.',
        );
      }
      return { hasConflict: reasons.length > 0, reasons };
    };
  }
}

const plain = (institution: string | null | undefined) =>
  institution?.trim().toLowerCase();
