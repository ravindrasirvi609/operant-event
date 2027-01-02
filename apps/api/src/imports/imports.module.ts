import { Module } from '@nestjs/common';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { ImportQueueService } from './import-queue.service';

@Module({
  controllers: [ImportsController],
  providers: [ImportsService, ImportQueueService],
  exports: [ImportsService],
})
export class ImportsModule {}
