import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PageQueryDto } from '../common/pagination/page';
import { PublicEventsService } from './public-events.service';

export class EventDirectoryQueryDto extends PageQueryDto {
  /** Matches the event, its city or its organization. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

/** Events of every organization, for anyone who is signed in. */
@UseGuards(JwtAuthGuard)
@Controller('events')
export class EventDirectoryController {
  constructor(private readonly publicEvents: PublicEventsService) {}

  @Get()
  findUpcoming(@Query() query: EventDirectoryQueryDto) {
    return this.publicEvents.findUpcoming(query);
  }
}
