import { Module } from '@nestjs/common';
import { SpeakersController } from './speakers.controller';
import { SpeakersService } from './speakers.service';
import { MyTalksController } from './my-talks.controller';
import { MyTalksService } from './my-talks.service';

@Module({
  controllers: [SpeakersController, MyTalksController],
  providers: [SpeakersService, MyTalksService],
  exports: [SpeakersService, MyTalksService],
})
export class SpeakersModule {}
