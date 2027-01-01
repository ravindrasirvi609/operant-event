import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { PublicEventsController } from './public-events.controller';
import { PublicEventsService } from './public-events.service';

@Module({
  imports: [FilesModule],
  controllers: [PublicEventsController],
  providers: [PublicEventsService],
})
export class PublicEventsModule {}
