import { Module } from '@nestjs/common';
import { SpeakersModule } from '../speakers/speakers.module';
import { MyEventsController } from './my-events.controller';
import { MyEventsService } from './my-events.service';

@Module({
  imports: [SpeakersModule],
  controllers: [MyEventsController],
  providers: [MyEventsService],
})
export class MyEventsModule {}
