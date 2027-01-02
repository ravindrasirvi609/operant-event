import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { ReviewAssignmentsService } from './review-assignments.service';
import { ConflictOfInterestService } from './conflict-of-interest.service';
import type { PrismaService } from '../common/prisma/prisma.service';


function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const base = {
    conference: { findFirst: jest.fn() },
    abstract: {
      findFirst: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
    },
    reviewer: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue({ id: 'reviewer-1' }),
    },
    user: { findMany: jest.fn(), findUnique: jest.fn() },
    reviewAssignment: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn((work: unknown) =>
      typeof work === 'function'
        ? (work as (tx: unknown) => unknown)(base)
        : Promise.all(work as Promise<unknown>[]),
    ),
  };

  const baseRecord = base as unknown as Record<
    string,
    Record<string, jest.Mock>
  >;

  for (const [model, methods] of Object.entries(overrides)) {
    Object.assign(baseRecord[model], methods);
  }

  return base as unknown as PrismaService;
}


function fakeEventEmitter(): EventEmitter2 {
  return { emit: jest.fn() } as unknown as EventEmitter2;
}

function buildService(
  prisma: PrismaService,
  coiResult: { hasConflict: boolean; reasons: string[] } = {
    hasConflict: false,
    reasons: [],
  },
  eventEmitter: EventEmitter2 = fakeEventEmitter(),
) {
  const coi = {
    check: jest.fn().mockResolvedValue(coiResult),
  } as unknown as ConflictOfInterestService;
  return new ReviewAssignmentsService(prisma, coi, eventEmitter);
}

const OPEN = ['PENDING', 'IN_PROGRESS', 'OVERDUE'];
const conferenceInOrg = { id: 'conf-1', organizationId: 'org-1' };
const abstractInConference = {
  id: 'abs-1',
  conferenceId: 'conf-1',
  title: 'A Study',
};


describe('ReviewAssignmentsService.findReviewsForAbstract', () => {
  it('rejects a conference outside the caller organization', async () => {
    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    });

    await expect(
      buildService(prisma).findReviewsForAbstract(
        'org-1',
        'conf-x',
        'abstract-1',
        'organizer-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists every assignment for the abstract with its submitted review, if any', async () => {
    const assignments = [
      {
        id: 'assignment-1',
        reviewerId: 'reviewer-1',
        reviewer: { userId: 'user-1' },
        review: { overallScore: 8 },
      },
      {
        id: 'assignment-2',
        reviewerId: 'reviewer-2',
        reviewer: { userId: 'user-2' },
        review: null,
      },
    ];

    const findAssignments = jest.fn().mockResolvedValue(assignments);

    const users = [
      {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'Reviewer One',
        email: 'reviewer1@example.com',
      },
      {
        id: 'user-2',
        firstName: 'Test',
        lastName: 'Reviewer Two',
        email: 'reviewer2@example.com',
      },
    ];

    const findUsers = jest.fn().mockResolvedValue(users);

    const prisma = fakePrisma({
      conference: {
        findFirst: jest.fn().mockResolvedValue(conferenceInOrg),
      },
      reviewAssignment: {
        findMany: findAssignments,
      },
      user: {
        findMany: findUsers,
      },
    });

    const result = await buildService(prisma).findReviewsForAbstract(
      'org-1',
      'conf-1',
      'abstract-1',
      'organizer-1',
    );

    expect(findAssignments).toHaveBeenCalledWith({
      where: {
        conferenceId: 'conf-1',
        abstractId: 'abstract-1',
      },
      include: {
        review: true,
        reviewer: true,
      },
    });

    expect(findUsers).toHaveBeenCalledWith({
      where: {
        id: {
          in: ['user-1', 'user-2'],
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
      },
    });

    expect(result).toEqual([
      {
        ...assignments[0],
        reviewer: {
          userId: 'user-1',
          user: users[0],
        },
      },
      {
        ...assignments[1],
        reviewer: {
          userId: 'user-2',
          user: users[1],
        },
      },
    ]);
  });
});


describe('ReviewAssignmentsService.reassign', () => {
  it('cancels the old assignment and creates a new one referencing it', async () => {
    const oldAssignment = {
      id: 'assignment-1',
      conferenceId: 'conf-1',
      abstractId: 'abs-1',
    };
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const create = jest.fn().mockResolvedValue({ id: 'assignment-2' });
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(conferenceInOrg) },
      reviewAssignment: {
        findFirst: jest.fn().mockResolvedValue(oldAssignment),
        updateMany,
        create,
      },
    });

    await buildService(prisma).reassign('org-1', 'assignment-1', 'reviewer-2');

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'assignment-1', status: { in: OPEN } },
      data: { status: 'CANCELLED' },
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        conferenceId: 'conf-1',
        abstractId: 'abs-1',
        reviewerId: 'reviewer-2',
        dueDate: undefined,
        status: 'PENDING',
        conflictOfInterest: false,
        reassignedFromId: 'assignment-1',
      },
    });
  });

  it('emits review.assigned for the new reviewer', async () => {
    const oldAssignment = {
      id: 'assignment-1',
      conferenceId: 'conf-1',
      abstractId: 'abs-1',
    };
    const eventEmitter = fakeEventEmitter();
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(conferenceInOrg) },
      abstract: {
        findFirst: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ title: 'A Study' }),
      },
      reviewer: {
        findMany: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ userId: 'user-3' }),
      },
      reviewAssignment: {
        findFirst: jest.fn().mockResolvedValue(oldAssignment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'assignment-2' }),
      },
    });

    await buildService(prisma, undefined, eventEmitter).reassign(
      'org-1',
      'assignment-1',
      'reviewer-2',
    );

    expect(eventEmitter.emit).toHaveBeenCalledWith('review.assigned', {
      organizationId: 'org-1',
      conferenceId: 'conf-1',
      userId: 'user-3',
      templateData: { abstractTitle: 'A Study' },
      entityType: 'reviewAssignment',
      entityId: 'assignment-2',
    });
  });
});

describe('ReviewAssignmentsService.declineByUserId / declareConflictByUserId', () => {
  const answered = (count: number, mine: object | null = null) =>
    fakePrisma({
      reviewAssignment: {
        updateMany: jest.fn().mockResolvedValue({ count }),
        findFirst: jest.fn().mockResolvedValue(mine),
      },
    });
  const where = {
    id: 'assignment-1',
    reviewer: { userId: 'user-1' },
    status: { in: OPEN },
  };

  it('declines an open assignment of the caller', async () => {
    const prisma = answered(1);

    await buildService(prisma).declineByUserId('user-1', 'assignment-1');

    expect(prisma.reviewAssignment.updateMany).toHaveBeenCalledWith({
      where,
      data: { status: 'DECLINED' },
    });
  });

  it('cancels the assignment and remembers a declared conflict', async () => {
    const prisma = answered(1);

    await buildService(prisma).declareConflictByUserId(
      'user-1',
      'assignment-1',
    );

    expect(prisma.reviewAssignment.updateMany).toHaveBeenCalledWith({
      where,
      data: { status: 'CANCELLED', conflictOfInterest: true },
    });
  });

  it('refuses the assignment of somebody else', async () => {
    await expect(
      buildService(answered(0)).declineByUserId('user-1', 'assignment-x'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('leaves a submitted review as it is', async () => {
    await expect(
      buildService(
        answered(0, { id: 'assignment-1' }),
      ).declareConflictByUserId('user-1', 'assignment-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('ReviewAssignmentsService *ByUserId wrappers', () => {
  it('findMineByUserId aggregates assignments across every Reviewer record the user has (one per org)', async () => {
    const findManyReviewers = jest
      .fn()
      .mockResolvedValue([{ id: 'reviewer-1' }, { id: 'reviewer-2' }]);
    const findManyAssignments = jest.fn().mockResolvedValue([]);
    const prisma = fakePrisma({
      reviewer: { findMany: findManyReviewers },
      reviewAssignment: { findMany: findManyAssignments },
    });

    await buildService(prisma).findMineByUserId('user-1');

    expect(findManyReviewers).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      select: { id: true },
    });
    expect(findManyAssignments).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { reviewerId: { in: ['reviewer-1', 'reviewer-2'] } },
      }),
    );
  });

  it('findMineByUserId returns an empty list without querying assignments when the user is not a reviewer anywhere', async () => {
    const findManyAssignments = jest.fn();
    const prisma = fakePrisma({
      reviewer: { findMany: jest.fn().mockResolvedValue([]) },
      reviewAssignment: { findMany: findManyAssignments },
    });

    const result = await buildService(prisma).findMineByUserId('user-1');

    expect(result).toEqual([]);
    expect(findManyAssignments).not.toHaveBeenCalled();
  });
});

describe('ReviewAssignmentsService.findMineByUserId (blind-review projection)', () => {
  function assignmentWith(reviewMode: string) {
    return {
      id: 'assignment-1',
      status: 'PENDING',
      dueDate: null,
      assignedAt: new Date('2027-01-01'),
      review: null,
      abstract: {
        id: 'abs-1',
        title: 'A study',
        submissionType: 'ORAL',
        status: 'UNDER_REVIEW',
        submittedBy: 'user-99',
        conference: { settings: { reviewMode } },
      },
    };
  }

  it('never exposes submittedBy when the conference uses double-blind review', async () => {
    const prisma = fakePrisma({
      reviewer: { findMany: jest.fn().mockResolvedValue([{ id: 'r-1' }]) },
      reviewAssignment: {
        findMany: jest.fn().mockResolvedValue([assignmentWith('DOUBLE_BLIND')]),
      },
    });

    const [result] = await buildService(prisma).findMineByUserId('user-1');

    expect(result.abstract).not.toHaveProperty('submittedBy');
  });

  it('never exposes submittedBy when the conference uses single-blind review', async () => {
    const prisma = fakePrisma({
      reviewer: { findMany: jest.fn().mockResolvedValue([{ id: 'r-1' }]) },
      reviewAssignment: {
        findMany: jest.fn().mockResolvedValue([assignmentWith('SINGLE_BLIND')]),
      },
    });

    const [result] = await buildService(prisma).findMineByUserId('user-1');

    expect(result.abstract).not.toHaveProperty('submittedBy');
  });

  it('exposes submittedBy when the conference uses open review', async () => {
    const prisma = fakePrisma({
      reviewer: { findMany: jest.fn().mockResolvedValue([{ id: 'r-1' }]) },
      reviewAssignment: {
        findMany: jest.fn().mockResolvedValue([assignmentWith('OPEN')]),
      },
    });

    const [result] = await buildService(prisma).findMineByUserId('user-1');

    expect(result.abstract).toHaveProperty('submittedBy', 'user-99');
  });
});

describe('ReviewAssignmentsService.dashboard', () => {
  it('reports assigned/completed/overdue counts scoped to the conference', async () => {
    const count = jest
      .fn()
      .mockResolvedValueOnce(10) // total
      .mockResolvedValueOnce(6) // completed
      .mockResolvedValueOnce(1); // overdue
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(conferenceInOrg) },
      reviewAssignment: { count },
    });

    const dashboard = await buildService(prisma).dashboard('org-1', 'conf-1');

    expect(dashboard).toEqual({ assigned: 10, completed: 6, overdue: 1 });
  });
});

describe('ReviewAssignmentsService.findReviewsForAbstract', () => {
  it('rejects a conference outside the caller organization', async () => {
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      buildService(prisma).findReviewsForAbstract(
        'org-1',
        'conf-x',
        'abstract-1',
        'organizer-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists every assignment for the abstract with its submitted review, if any', async () => {
    const assignments = [
  {
    id: 'assignment-1',
    reviewerId: 'reviewer-1',
    reviewer: { userId: 'user-1' },
    review: { overallScore: 8 },
  },
  {
    id: 'assignment-2',
    reviewerId: 'reviewer-2',
    reviewer: { userId: 'user-2' },
    review: null,
  },
];
    const findMany = jest.fn().mockResolvedValue(assignments);
const prisma = fakePrisma({
  conference: {
    findFirst: jest.fn().mockResolvedValue(conferenceInOrg),
  },
  reviewAssignment: { findMany },
  user: {
    findMany: jest.fn().mockResolvedValue([
      {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'Reviewer One',
        email: 'reviewer1@example.com',
      },
      {
        id: 'user-2',
        firstName: 'Test',
        lastName: 'Reviewer Two',
        email: 'reviewer2@example.com',
      },
    ]),
  },
});

    const result = await buildService(prisma).findReviewsForAbstract(
      'org-1',
      'conf-1',
      'abstract-1',
      'organizer-1',
    );

    expect(findMany).toHaveBeenCalledWith({
      where: { conferenceId: 'conf-1', abstractId: 'abstract-1' },
      include: { review: true, reviewer: true },
    });
expect(result).toEqual([
  {
    ...assignments[0],
    reviewer: {
      ...assignments[0].reviewer,
      user: {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'Reviewer One',
        email: 'reviewer1@example.com',
      },
    },
  },
  {
    ...assignments[1],
    reviewer: {
      ...assignments[1].reviewer,
      user: {
        id: 'user-2',
        firstName: 'Test',
        lastName: 'Reviewer Two',
        email: 'reviewer2@example.com',
      },
    },
  },
]);  });
});

describe('ReviewAssignmentsService.checkConflict', () => {
  it('returns the conflict check for a reviewer and abstract in the organization', async () => {
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(conferenceInOrg) },
      abstract: {
        findFirst: jest.fn().mockResolvedValue(abstractInConference),
      },
    });
    const coiResult = {
      hasConflict: true,
      reasons: ['Reviewer is a co-author on this abstract.'],
    };
    const service = buildService(prisma, coiResult);

    const result = await service.checkConflict(
      'org-1',
      'conf-1',
      'reviewer-1',
      'abstract-1',
    );

    expect(result).toEqual(coiResult);
  });
});

describe('ReviewAssignmentsService.markOverdue', () => {
  it('flips PENDING/IN_PROGRESS assignments past their due date to OVERDUE', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 3 });
    const prisma = fakePrisma({ reviewAssignment: { updateMany } });

    const result = await buildService(prisma).markOverdue();

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        dueDate: { lt: expect.any(Date) },
      },
      data: { status: 'OVERDUE' },
    });
    expect(result).toEqual({ count: 3 });
  });
});
