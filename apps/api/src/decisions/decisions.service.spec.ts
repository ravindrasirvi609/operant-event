import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { DecisionsService } from './decisions.service';
import type { PrismaService } from '../common/prisma/prisma.service';

function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const base = {
    abstract: {
      findFirst: jest.fn(),
      findUnique: jest
        .fn()
        .mockResolvedValue({ submittedBy: 'author-1', authors: [] }),
      update: jest.fn(),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({ email: 'chair@example.com' }),
    },
    abstractDecision: { create: jest.fn() },
    abstractRevisionRequest: { create: jest.fn(), updateMany: jest.fn() },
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

const abstractInOrg = {
  id: 'abs-1',
  conferenceId: 'conf-1',
  currentVersionId: 'version-3',
  submittedBy: 'author-1',
  title: 'A Study',
  status: 'UNDER_REVIEW',
  _count: { presentationAssignments: 0 },
};

describe('DecisionsService on your own abstract', () => {
  it('refuses a decision and a request for changes', async () => {
    const prisma = fakePrisma({
      abstract: { findFirst: jest.fn().mockResolvedValue(abstractInOrg) },
    });
    const service = new DecisionsService(prisma, fakeEventEmitter());

    await expect(
      service.recordDecision('org-1', 'abs-1', 'author-1', {
        decision: 'ACCEPTED',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.requestRevision('org-1', 'abs-1', 'author-1', { reason: 'x' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.abstract.update).not.toHaveBeenCalled();
  });
});

describe('DecisionsService and the state of the abstract', () => {
  const decide = (
    changes: object,
    decision: 'ACCEPTED' | 'REJECTED',
  ): Promise<unknown> =>
    new DecisionsService(
      fakePrisma({
        abstract: {
          findFirst: jest.fn().mockResolvedValue({
            ...abstractInOrg,
            ...changes,
          }),
        },
      }),
      fakeEventEmitter(),
    ).recordDecision('org-1', 'abs-1', 'chair-1', { decision });

  it.each(['DRAFT', 'WITHDRAWN'])('refuses a %s abstract', async (status) => {
    await expect(decide({ status }, 'ACCEPTED')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('only keeps an abstract in the programme accepted', async () => {
    const scheduled = { _count: { presentationAssignments: 1 } };

    await expect(decide(scheduled, 'REJECTED')).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(decide(scheduled, 'ACCEPTED')).resolves.not.toThrow();
  });
});

describe('DecisionsService.recordDecision', () => {
  it('rejects an abstract outside the caller organization', async () => {
    const prisma = fakePrisma({
      abstract: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      new DecisionsService(prisma, fakeEventEmitter()).recordDecision(
        'org-1',
        'abs-x',
        'user-1',
        {
          decision: 'ACCEPTED',
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('records the decision referencing the effective version and updates the abstract status', async () => {
    const decisionCreate = jest.fn().mockResolvedValue({ id: 'decision-1' });
    const abstractUpdate = jest
      .fn()
      .mockResolvedValue({ id: 'abs-1', status: 'ACCEPTED' });
    const prisma = fakePrisma({
      abstract: {
        findFirst: jest.fn().mockResolvedValue(abstractInOrg),
        update: abstractUpdate,
      },
      abstractDecision: { create: decisionCreate },
    });

    await new DecisionsService(prisma, fakeEventEmitter()).recordDecision(
      'org-1',
      'abs-1',
      'chair-1',
      {
        decision: 'ACCEPTED',
        reason: 'Strong methodology',
      },
    );

    expect(decisionCreate).toHaveBeenCalledWith({
      data: {
        abstractId: 'abs-1',
        decision: 'ACCEPTED',
        reason: 'Strong methodology',
        decidedBy: 'chair-1',
        effectiveVersionId: 'version-3',
      },
    });
    expect(abstractUpdate).toHaveBeenCalledWith({
      where: { id: 'abs-1' },
      data: { status: 'ACCEPTED' },
    });
  });

  it('never derives the decision from any Review row — it always takes the caller-supplied decision verbatim', async () => {
    const abstractUpdate = jest
      .fn()
      .mockResolvedValue({ id: 'abs-1', status: 'WAITLISTED' });
    const prisma = fakePrisma({
      abstract: {
        findFirst: jest.fn().mockResolvedValue(abstractInOrg),
        update: abstractUpdate,
      },
      abstractDecision: {
        create: jest.fn().mockResolvedValue({ id: 'decision-1' }),
      },
    });

    await new DecisionsService(prisma, fakeEventEmitter()).recordDecision(
      'org-1',
      'abs-1',
      'chair-1',
      { decision: 'WAITLISTED' },
    );

    expect(abstractUpdate).toHaveBeenCalledWith({
      where: { id: 'abs-1' },
      data: { status: 'WAITLISTED' },
    });
  });

  it('emits abstract.accepted when the decision is ACCEPTED', async () => {
    const eventEmitter = fakeEventEmitter();
    const prisma = fakePrisma({
      abstract: {
        findFirst: jest.fn().mockResolvedValue(abstractInOrg),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'abs-1', status: 'ACCEPTED' }),
      },
      abstractDecision: {
        create: jest.fn().mockResolvedValue({ id: 'decision-1' }),
      },
    });

    await new DecisionsService(prisma, eventEmitter).recordDecision(
      'org-1',
      'abs-1',
      'chair-1',
      {
        decision: 'ACCEPTED',
      },
    );

    expect(eventEmitter.emit).toHaveBeenCalledWith('abstract.accepted', {
      organizationId: 'org-1',
      conferenceId: 'conf-1',
      userId: 'author-1',
      templateData: { abstractTitle: 'A Study' },
      entityType: 'abstract',
      entityId: 'abs-1',
    });
  });

  it.each([
    ['REJECTED', 'abstract.rejected'],
    ['WAITLISTED', 'abstract.waitlisted'],
    ['REVISION_REQUIRED', 'abstract.revision_required'],
  ] as const)(
    'tells the author about %s, with the reason when there is one',
    async (decision, event) => {
      const eventEmitter = fakeEventEmitter();
      const service = new DecisionsService(
        fakePrisma({
          abstract: {
            findFirst: jest.fn().mockResolvedValue(abstractInOrg),
            update: jest.fn(),
          },
        }),
        eventEmitter,
      );
      const message = (reason: string) => ({
        organizationId: 'org-1',
        conferenceId: 'conf-1',
        userId: 'author-1',
        templateData: { abstractTitle: 'A Study', reason },
        entityType: 'abstract',
        entityId: 'abs-1',
      });

      await service.recordDecision('org-1', 'abs-1', 'chair-1', {
        decision,
        reason: 'Outside the scope.',
      });
      await service.recordDecision('org-1', 'abs-1', 'chair-1', { decision });

      expect(eventEmitter.emit).toHaveBeenNthCalledWith(
        1,
        event,
        message('Outside the scope.'),
      );
      expect(eventEmitter.emit).toHaveBeenNthCalledWith(2, event, message(''));
    },
  );
});

describe('DecisionsService.requestRevision', () => {
  it('creates a revision request and moves the abstract to REVISION_REQUIRED', async () => {
    const revisionCreate = jest.fn().mockResolvedValue({ id: 'revision-1' });
    const abstractUpdate = jest
      .fn()
      .mockResolvedValue({ id: 'abs-1', status: 'REVISION_REQUIRED' });
    const prisma = fakePrisma({
      abstract: {
        findFirst: jest.fn().mockResolvedValue(abstractInOrg),
        update: abstractUpdate,
      },
      abstractRevisionRequest: { create: revisionCreate },
    });

    await new DecisionsService(prisma, fakeEventEmitter()).requestRevision(
      'org-1',
      'abs-1',
      'chair-1',
      {
        reason: 'Please revise the methodology section.',
      },
    );

    expect(revisionCreate).toHaveBeenCalledWith({
      data: {
        abstractId: 'abs-1',
        requestedBy: 'chair-1',
        reason: 'Please revise the methodology section.',
        dueDate: undefined,
      },
    });
    expect(abstractUpdate).toHaveBeenCalledWith({
      where: { id: 'abs-1' },
      data: { status: 'REVISION_REQUIRED' },
    });
  });

  it('emits abstract.revision_required with the reason as template data', async () => {
    const eventEmitter = fakeEventEmitter();
    const prisma = fakePrisma({
      abstract: {
        findFirst: jest.fn().mockResolvedValue(abstractInOrg),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'abs-1', status: 'REVISION_REQUIRED' }),
      },
      abstractRevisionRequest: {
        create: jest.fn().mockResolvedValue({ id: 'revision-1' }),
      },
    });

    await new DecisionsService(prisma, eventEmitter).requestRevision(
      'org-1',
      'abs-1',
      'chair-1',
      {
        reason: 'Please revise the methodology section.',
      },
    );

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'abstract.revision_required',
      {
        organizationId: 'org-1',
        conferenceId: 'conf-1',
        userId: 'author-1',
        templateData: {
          abstractTitle: 'A Study',
          reason: 'Please revise the methodology section.',
        },
        entityType: 'abstract',
        entityId: 'abs-1',
      },
    );
  });
});
