import { processExportJob } from './export.processor';

function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const base = {
    exportJob: { findUnique: jest.fn(), update: jest.fn() },
    abstract: { findMany: jest.fn().mockResolvedValue([]) },
    registration: { findMany: jest.fn().mockResolvedValue([]) },
    payment: { findMany: jest.fn().mockResolvedValue([]) },
    auditLog: { findMany: jest.fn().mockResolvedValue([]) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    file: { create: jest.fn() },
  };
  const baseRecord = base as unknown as Record<string, Record<string, jest.Mock>>;
  for (const [model, methods] of Object.entries(overrides)) {
    Object.assign(baseRecord[model], methods);
  }
  return base as unknown as import('@operant-event/database').PrismaClient;
}

function fakeStorage(upload = jest.fn().mockResolvedValue({ bucket: 'local', storageKey: 'org-1/exports/job-1.csv' })) {
  return { upload, getDownloadUrl: jest.fn() };
}

const queuedJob = {
  id: 'job-1',
  organizationId: 'org-1',
  conferenceId: 'conf-1',
  requestedBy: 'user-1',
  type: 'ABSTRACTS',
  status: 'QUEUED',
};

describe('processExportJob', () => {
  it('does nothing when the job no longer exists', async () => {
    const prisma = fakePrisma({ exportJob: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn() } });

    await processExportJob('job-1', { prisma, storage: fakeStorage() as never });

    expect(prisma.exportJob.update).not.toHaveBeenCalled();
  });

  it('marks an export as failed when its first run was cut off', async () => {
    const update = jest.fn();
    const upload = jest.fn();
    const findUnique = jest.fn().mockResolvedValue({ ...queuedJob, status: 'RUNNING' });
    const prisma = fakePrisma({ exportJob: { findUnique, update } });

    await processExportJob('job-1', { prisma, storage: fakeStorage(upload) as never });

    expect(upload).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: { status: 'FAILED', error: expect.stringContaining('took too long') },
    });
  });

  it('leaves a finished export alone when it is delivered again', async () => {
    const update = jest.fn();
    const findUnique = jest.fn().mockResolvedValue({ ...queuedJob, status: 'DONE' });
    const prisma = fakePrisma({ exportJob: { findUnique, update } });

    await processExportJob('job-1', { prisma, storage: fakeStorage() as never });

    expect(update).not.toHaveBeenCalled();
  });

  it('flips to RUNNING, queries the right table for the type, uploads the CSV, and flips to DONE with resultFileId', async () => {
    const update = jest.fn();
    const fileCreate = jest.fn().mockResolvedValue({ id: 'file-1' });
    const abstractFindMany = jest.fn().mockResolvedValue([
      { id: 'abs-1', submissionNumber: 'ABS-000001', title: 'A Study', submissionType: 'ORAL', status: 'ACCEPTED', track: null, submittedAt: null, submittedBy: 'user-2' },
    ]);
    const upload = jest.fn().mockResolvedValue({ bucket: 'local', storageKey: 'org-1/exports/job-1.csv' });
    const prisma = fakePrisma({
      exportJob: { findUnique: jest.fn().mockResolvedValue(queuedJob), update },
      abstract: { findMany: abstractFindMany },
      file: { create: fileCreate },
    });

    await processExportJob('job-1', { prisma, storage: fakeStorage(upload) as never });

    expect(update).toHaveBeenCalledWith({ where: { id: 'job-1' }, data: { status: 'RUNNING' } });
    expect(abstractFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { conferenceId: 'conf-1', conference: { organizationId: 'org-1' } } }),
    );
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'org-1/exports/job-1.csv', mimeType: 'text/csv' }),
    );
    expect(fileCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        storageKey: 'org-1/exports/job-1.csv',
        uploadedBy: 'user-1',
      }),
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: { status: 'DONE', resultFileId: 'file-1', completedAt: expect.any(Date) },
    });
  });

  it('flips to FAILED with the error message when anything throws, and re-throws so that it is logged', async () => {
    const update = jest.fn();
    const prisma = fakePrisma({
      exportJob: { findUnique: jest.fn().mockResolvedValue(queuedJob), update },
      abstract: { findMany: jest.fn().mockRejectedValue(new Error('DB unavailable')) },
    });

    await expect(processExportJob('job-1', { prisma, storage: fakeStorage() as never })).rejects.toThrow(
      'DB unavailable',
    );

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: { status: 'FAILED', error: 'DB unavailable' },
    });
  });
});
