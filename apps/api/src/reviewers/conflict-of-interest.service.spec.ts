import { NotFoundException } from '@nestjs/common';
import { ConflictOfInterestService } from './conflict-of-interest.service';
import type { PrismaService } from '../common/prisma/prisma.service';

const AUTHOR = { email: 'author@example.com', institution: 'Other Institute' };

/** What the service finds for reviewer-1 (an account at AIIMS) and abs-1. */
const check = ({
  submittedBy = 'somebody-else',
  author = AUTHOR,
  declared = [] as object[],
  reviewerId = 'reviewer-1',
}) =>
  new ConflictOfInterestService({
    reviewer: {
      findMany: () =>
        Promise.resolve([
          {
            id: 'reviewer-1',
            userId: 'user-1',
            profile: { institution: 'AIIMS Delhi' },
          },
        ]),
    },
    abstract: {
      findMany: () =>
        Promise.resolve([{ id: 'abs-1', submittedBy, authors: [{ author }] }]),
    },
    reviewAssignment: { findMany: () => Promise.resolve(declared) },
    user: {
      findMany: () =>
        Promise.resolve([{ id: 'user-1', email: 'reviewer@example.com' }]),
    },
  } as unknown as PrismaService).check(reviewerId, 'abs-1');

describe('ConflictOfInterestService.check', () => {
  it('throws NotFoundException for an unknown reviewer', async () => {
    await expect(check({ reviewerId: 'reviewer-x' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reports no conflict for a stranger to the abstract', async () => {
    await expect(check({})).resolves.toEqual({
      hasConflict: false,
      reasons: [],
    });
  });

  it.each([
    [
      'is a co-author, however the address was typed',
      { author: { ...AUTHOR, email: 'Reviewer@Example.com' } },
      'Reviewer is an author of this abstract.',
    ],
    [
      'submitted it without being listed as an author',
      { submittedBy: 'user-1' },
      'Reviewer is an author of this abstract.',
    ],
    [
      'works where a co-author works',
      { author: { ...AUTHOR, institution: 'aiims delhi ' } },
      'Reviewer shares an institution with a co-author on this abstract.',
    ],
    [
      'declared a conflict earlier',
      { declared: [{ reviewerId: 'reviewer-1', abstractId: 'abs-1' }] },
      'Reviewer declared a conflict of interest with this abstract.',
    ],
  ])('flags a conflict when the reviewer %s', async (_, facts, reason) => {
    await expect(check(facts)).resolves.toEqual({
      hasConflict: true,
      reasons: [reason],
    });
  });
});
