import { Injectable } from '@nestjs/common';
import type { EmailJob } from '@operant-event/jobs';
import { JobQueueService } from '../common/jobs/job-queue.service';

@Injectable()
export class EmailQueueService {
  constructor(private readonly jobs: JobQueueService) {}

  enqueue(job: EmailJob): Promise<void> {
    return this.jobs.add('email', job);
  }
}
