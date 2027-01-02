import type { PrismaClient } from '@operant-event/database';
import type { StorageProvider } from '@operant-event/storage';
import type { EmailJob } from './processors/email-job.types';
import { processEmailJob, type SendEmailFn } from './processors/email.processor';
import { processExportJob } from './processors/export.processor';
import { processImportJob } from './processors/import.processor';

/** What each queue carries. vercel.json names the same queues. */
export interface JobPayloads {
  email: EmailJob;
  'csv-export': { exportJobId: string };
  'csv-import': { importJobId: string };
}

export type JobQueueName = keyof JobPayloads;

export interface JobDeps {
  prisma: PrismaClient;
  storage: StorageProvider;
  /** `null` without a Resend key: emails are then logged and skipped. */
  sendEmail: SendEmailFn | null;
  fromAddress: string;
}

/** Does one job. Throws when it failed; only an email is worth trying again. */
export async function runJob<Q extends JobQueueName>(
  queue: Q,
  payload: JobPayloads[Q],
  jobId: string,
  deps: JobDeps,
): Promise<void> {
  switch (queue) {
    case 'email':
      return processEmailJob(payload as EmailJob, jobId, deps.sendEmail, { fromAddress: deps.fromAddress });
    case 'csv-export':
      return processExportJob((payload as JobPayloads['csv-export']).exportJobId, deps);
    case 'csv-import':
      return processImportJob((payload as JobPayloads['csv-import']).importJobId, deps);
    default:
      throw new Error(`Unknown queue "${String(queue)}".`);
  }
}
