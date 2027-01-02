import {
  Controller,
  Get,
  Headers,
  Inject,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Env } from '@operant-event/config';
import { AccountDeletionService } from '../auth/account-deletion.service';
import { ENV } from '../common/env/env.module';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import { RemindersService } from '../notifications/reminders.service';
import { ReviewAssignmentsService } from '../reviewers/review-assignments.service';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Called once a day by the schedule in vercel.json. Safe to call again. */
@ApiExcludeController()
@Controller('daily-tasks')
export class DailyTasksController {
  private readonly logger = new Logger(DailyTasksController.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly reviewAssignments: ReviewAssignmentsService,
    private readonly reminders: RemindersService,
    private readonly accountDeletion: AccountDeletionService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  @Get()
  async run(@Headers('authorization') authorization = '') {
    const secret = this.env.CRON_SECRET;
    if (
      !secret ||
      !timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`))
    ) {
      throw new UnauthorizedException();
    }

    const tasks: [name: string, run: () => Promise<unknown>][] = [
      ['overdue reviews', () => this.reviewAssignments.markOverdue()],
      ['review reminders', () => this.reminders.emitReviewDueReminders()],
      ['event reminders', () => this.reminders.emitConferenceReminders()],
      ['account deletion', () => this.accountDeletion.deleteDueAccounts()],
      ['old rate limits', () => this.rateLimiter.deleteExpired()],
    ];
    const failed: string[] = [];
    for (const [name, run] of tasks) {
      try {
        await run();
      } catch (error) {
        failed.push(name);
        this.logger.error(
          `The daily task "${name}" failed.`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
    if (failed.length > 0) {
      // Shows the run as failed in the list of schedules.
      throw new InternalServerErrorException(`Failed: ${failed.join(', ')}.`);
    }
    return { ok: true };
  }
}
