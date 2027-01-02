import { Injectable } from '@nestjs/common';
import { JobQueueService } from '../common/jobs/job-queue.service';

@Injectable()
export class ImportQueueService {
  constructor(private readonly jobs: JobQueueService) {}

  enqueue(importJobId: string): Promise<void> {
    return this.jobs.add('csv-import', { importJobId });
  }
}
