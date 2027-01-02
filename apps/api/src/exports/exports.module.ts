import { Module } from '@nestjs/common';
import { ExportsController } from './exports.controller';
import { ExportsService } from './exports.service';
import { ExportQueueService } from './export-queue.service';

@Module({
  controllers: [ExportsController],
  providers: [ExportsService, ExportQueueService],
  exports: [ExportsService],
})
export class ExportsModule {}
