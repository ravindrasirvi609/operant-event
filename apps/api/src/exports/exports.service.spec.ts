import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { ExportsService } from './exports.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { ExportQueueService } from './export-queue.service';

function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const base = {
    conference: { findFirst: jest.fn().mockResolvedValue({ id: 'conf-1' }) },
    exportJob: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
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

function fakeQueue(): ExportQueueService {
  return {
    enqueue: jest.fn().mockResolvedValue(undefined),
  } as unknown as ExportQueueService;
}

const ALL = new Set<string>(Object.values(PERMISSIONS));

describe('ExportsService.create', () => {
  it.each([
    ['ABSTRACTS', 'abstract.read'],
    ['REGISTRATIONS', 'registration.read'],
    ['PAYMENTS', 'payment.manage'],
    ['AUDIT_LOG', 'audit.view'],
  ] as const)('exports %s only to those with %s', async (type, needed) => {
    const service = new ExportsService(fakePrisma(), fakeQueue());
    const others = new Set([...ALL].filter((key) => key !== needed));

    await expect(
      service.create('org-1', 'conf-1', 'user-1', type, others),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws NotFoundException when the conference is outside the caller organization', async () => {
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    const service = new ExportsService(prisma, fakeQueue());

    await expect(
      service.create('org-1', 'conf-x', 'user-1', 'ABSTRACTS', ALL),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a QUEUED ExportJob row and enqueues it for processing — never blocking on the actual export', async () => {
    const create = jest
      .fn()
      .mockResolvedValue({ id: 'export-1', status: 'QUEUED' });
    const queue = fakeQueue();
    const prisma = fakePrisma({ exportJob: { create, findFirst: jest.fn() } });
    const service = new ExportsService(prisma, queue);

    const result = await service.create(
      'org-1',
      'conf-1',
      'user-1',
      'ABSTRACTS',
      ALL,
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        conferenceId: 'conf-1',
        requestedBy: 'user-1',
        type: 'ABSTRACTS',
        status: 'QUEUED',
      },
    });
    expect(queue.enqueue).toHaveBeenCalledWith('export-1');
    expect(result).toEqual({ id: 'export-1', status: 'QUEUED' });
  });
});

describe('ExportsService.findById', () => {
  it('throws NotFoundException when the export job is outside the caller organization', async () => {
    const prisma = fakePrisma({
      exportJob: {
        create: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    });
    const service = new ExportsService(prisma, fakeQueue());

    await expect(service.findById('org-1', 'export-x', ALL)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns the export job for a caller within the organization', async () => {
    const job = { id: 'export-1', status: 'DONE' };
    const prisma = fakePrisma({
      exportJob: {
        create: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(job),
      },
    });
    const service = new ExportsService(prisma, fakeQueue());

    await expect(service.findById('org-1', 'export-1', ALL)).resolves.toEqual(job);
  });
});

describe('ExportsService.findAllForConference', () => {
  it('throws NotFoundException when the conference is outside the caller organization', async () => {
    const prisma = fakePrisma({
      conference: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    const service = new ExportsService(prisma, fakeQueue());

    await expect(
      service.findAllForConference('org-1', 'conf-x', ALL),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists export jobs for the conference, most recent first', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'export-1' }]);
    const prisma = fakePrisma({
      exportJob: { create: jest.fn(), findFirst: jest.fn(), findMany },
    });
    const service = new ExportsService(prisma, fakeQueue());

    const result = await service.findAllForConference(
      'org-1',
      'conf-1',
      new Set([PERMISSIONS.PAYMENT_MANAGE]),
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'org-1',
        conferenceId: 'conf-1',
        type: { in: ['PAYMENTS'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    expect(result).toEqual([{ id: 'export-1' }]);
  });
});
