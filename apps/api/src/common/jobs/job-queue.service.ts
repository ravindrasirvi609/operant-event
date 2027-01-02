import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Resend } from 'resend';
import { send } from '@vercel/queue';
import type { Env } from '@operant-event/config';
import {
  runJob,
  type JobDeps,
  type JobPayloads,
  type JobQueueName,
} from '@operant-event/jobs';
import { createStorageProvider } from '@operant-event/storage';
import { ENV } from '../env/env.module';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Work that nobody should wait for. On Vercel it goes to Vercel Queues, which
 * apps/worker serves. Elsewhere, such as on a developer's machine, there is no
 * queue, so this process does it itself, once.
 */
@Injectable()
export class JobQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(JobQueueService.name);
  private readonly running = new Set<Promise<void>>();
  private readonly localDeps: JobDeps;

  constructor(
    @Inject(ENV) private readonly env: Env,
    prisma: PrismaService,
  ) {
    const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
    this.localDeps = {
      prisma,
      storage: createStorageProvider(env),
      sendEmail: resend
        ? (payload, options) => resend.emails.send(payload, options)
        : null,
      fromAddress: env.EMAIL_FROM_ADDRESS ?? 'noreply@example.com',
    };
  }

  async add<Q extends JobQueueName>(
    queue: Q,
    payload: JobPayloads[Q],
  ): Promise<void> {
    if (this.env.VERCEL) {
      await send(queue, payload);
      return;
    }
    const job = runJob(queue, payload, randomUUID(), this.localDeps)
      .catch((error: unknown) =>
        this.logger.error(
          `A job on "${queue}" failed.`,
          error instanceof Error ? error.stack : String(error),
        ),
      )
      .finally(() => this.running.delete(job));
    this.running.add(job);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.running);
  }
}
