import { Controller, Get, Query } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQueryDto } from '../common/pagination/page';
import { PublicEventsService } from './public-events.service';

export class EventDirectoryQueryDto extends PageQueryDto {
  /** Matches the event, its city or its organization. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

/** Events of every organization. Open to everyone, signed in or not. */
@Controller('events')
export class EventDirectoryController {
  constructor(private readonly publicEvents: PublicEventsService) {}

  @Get()
  findUpcoming(@Query() query: EventDirectoryQueryDto) {
    return this.publicEvents.findUpcoming(query);
  }
}
