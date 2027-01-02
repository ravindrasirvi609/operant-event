import type { PrismaClient } from '@operant-event/database';
import type { StorageProvider } from '@operant-event/storage';
import { toCsv } from '../csv';
import type { Person } from './export-row.types';
import { mapAbstractRow, mapAuditLogRow, mapPaymentRow, mapRegistrationRow } from './export-rows';

export interface ExportProcessorDeps {
  prisma: PrismaClient;
  storage: StorageProvider;
}

const PERSON = { select: { firstName: true, lastName: true, email: true } } as const;

/** Abstracts and the audit log keep only the id of a person. */
async function findPeople(prisma: PrismaClient, ids: (string | null)[]): Promise<Map<string, Person>> {
  const people = await prisma.user.findMany({
    where: { id: { in: [...new Set(ids.filter((id) => id !== null))] } },
    select: { id: true, ...PERSON.select },
  });
  return new Map(people.map((person) => [person.id, person]));
}

/**
 * `ExportJob.conferenceId` is nullable — AUDIT_LOG can reasonably run
 * org-wide (no conference filter) or scoped to one, depending on how the
 * job was requested; the other three types always have a conferenceId
 * since they're inherently conference-scoped data.
 */
async function fetchRowsForExport(
  prisma: PrismaClient,
  type: string,
  organizationId: string,
  conferenceId: string | null,
): Promise<Record<string, unknown>[]> {
  if (!conferenceId && type !== 'AUDIT_LOG') {
    // Without an event the queries below would read every organization's rows.
    throw new Error('This export has no conferenceId.');
  }
  const event = { conferenceId: conferenceId ?? '', conference: { organizationId } };
  switch (type) {
    case 'ABSTRACTS': {
      const rows = await prisma.abstract.findMany({
        where: event,
        include: { track: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      });
      const people = await findPeople(prisma, rows.map(({ submittedBy }) => submittedBy));
      return rows.map((row) => mapAbstractRow(row, people.get(row.submittedBy)));
    }
    case 'REGISTRATIONS': {
      const rows = await prisma.registration.findMany({
        where: event,
        include: {
          user: PERSON,
          registrationType: { select: { name: true, category: { select: { name: true } } } },
        },
        orderBy: { registeredAt: 'asc' },
      });
      return rows.map(mapRegistrationRow);
    }
    case 'PAYMENTS': {
      const rows = await prisma.payment.findMany({
        where: { order: event },
        include: {
          order: {
            select: {
              orderNumber: true,
              registration: { select: { registrationNumber: true, user: PERSON } },
            },
          },
        },
        orderBy: { order: { orderNumber: 'asc' } },
      });
      return rows.map(mapPaymentRow);
    }
    case 'AUDIT_LOG': {
      const rows = await prisma.auditLog.findMany({
        where: { organizationId, ...(conferenceId ? { conferenceId } : {}) },
        orderBy: { createdAt: 'desc' },
      });
      const people = await findPeople(prisma, rows.map(({ actorUserId }) => actorUserId));
      return rows.map((row) => mapAuditLogRow(row, people.get(row.actorUserId ?? '')));
    }
    default:
      throw new Error(`Unknown export type "${type}".`);
  }
}

export async function processExportJob(exportJobId: string, deps: ExportProcessorDeps): Promise<void> {
  const job = await deps.prisma.exportJob.findUnique({ where: { id: exportJobId } });
  if (!job) {
    console.warn(`[export.processor] ExportJob ${exportJobId} not found — skipping.`);
    return;
  }
  if (job.status !== 'QUEUED') {
    // Delivered a second time. Still running means the first run was cut off.
    if (job.status === 'RUNNING') {
      await deps.prisma.exportJob.update({
        where: { id: exportJobId },
        data: { status: 'FAILED', error: 'This export took too long and was stopped.' },
      });
    }
    return;
  }

  await deps.prisma.exportJob.update({ where: { id: exportJobId }, data: { status: 'RUNNING' } });

  try {
    const rows = await fetchRowsForExport(deps.prisma, job.type, job.organizationId, job.conferenceId);
    const csv = toCsv(rows);
    const buffer = Buffer.from(csv, 'utf8');
    const key = `${job.organizationId}/exports/${job.id}.csv`;
    const uploaded = await deps.storage.upload({ key, buffer, mimeType: 'text/csv' });

    const file = await deps.prisma.file.create({
      data: {
        organizationId: job.organizationId,
        fileName: `${job.type.toLowerCase()}-export.csv`,
        storageKey: uploaded.storageKey,
        mimeType: 'text/csv',
        size: buffer.length,
        bucket: uploaded.bucket,
        uploadedBy: job.requestedBy,
      },
    });

    await deps.prisma.exportJob.update({
      where: { id: exportJobId },
      data: { status: 'DONE', resultFileId: file.id, completedAt: new Date() },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error.';
    await deps.prisma.exportJob.update({
      where: { id: exportJobId },
      data: { status: 'FAILED', error: message },
    });
    throw error;
  }
}
