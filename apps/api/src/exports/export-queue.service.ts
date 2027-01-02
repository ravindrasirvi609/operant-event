import { Injectable } from '@nestjs/common';
import { JobQueueService } from '../common/jobs/job-queue.service';

@Injectable()
export class ExportQueueService {
  constructor(private readonly jobs: JobQueueService) {}

  enqueue(exportJobId: string): Promise<void> {
    return this.jobs.add('csv-export', { exportJobId });
  }
}
