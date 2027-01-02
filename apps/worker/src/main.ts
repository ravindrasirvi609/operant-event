import { QueueClient } from '@vercel/queue';
import { Resend } from 'resend';
import { loadEnv } from '@operant-event/config';
import { createPrismaClient } from '@operant-event/database';
import { runJob, type JobDeps, type JobPayloads, type JobQueueName } from '@operant-event/jobs';
import { createStorageProvider } from '@operant-event/storage';
import { retryAfterFailure } from './retry';

const env = loadEnv();
const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

const deps: JobDeps = {
  prisma: createPrismaClient({ connectionString: env.DATABASE_URL }),
  storage: createStorageProvider(env),
  sendEmail: resend ? (payload, options) => resend.emails.send(payload, options) : null,
  fromAddress: env.EMAIL_FROM_ADDRESS ?? 'noreply@example.com',
};

/**
 * Vercel Queues calls this for every message on the queues in vercel.json.
 * Nobody else can: the worker has no public address.
 */
export const POST = new QueueClient().handleCallback<JobPayloads[JobQueueName]>(
  (payload, { topicName, messageId }) => runJob(topicName as JobQueueName, payload, messageId, deps),
  {
    retry: (error, { topicName, messageId, deliveryCount }) => {
      console.error(`[worker] ${topicName} job ${messageId} failed (attempt ${deliveryCount}):`, error);
      return retryAfterFailure(topicName as JobQueueName, deliveryCount);
    },
  },
);
