import { Module } from '@nestjs/common';
import { MyEventsController } from './my-events.controller';
import { MyEventsService } from './my-events.service';

@Module({
  controllers: [MyEventsController],
  providers: [MyEventsService],
})
export class MyEventsModule {}
