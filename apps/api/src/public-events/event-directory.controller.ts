import { Controller, Get, Query } from '@nestjs/common';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQueryDto } from '../common/pagination/page';
import { PublicEventsService } from './public-events.service';

export class EventDirectoryQueryDto extends PageQueryDto {
  /** Matches the event, its city or its organization. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsIn(['upcoming', 'past'])
  when: 'upcoming' | 'past' = 'upcoming';
}

/** Events of every organization. Open to everyone, signed in or not. */
@Controller('events')
export class EventDirectoryController {
  constructor(private readonly publicEvents: PublicEventsService) {}

  @Get()
  findEvents(@Query() query: EventDirectoryQueryDto) {
    return this.publicEvents.findEvents(query);
  }
}
