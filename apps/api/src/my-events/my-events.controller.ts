import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MyEventsService } from './my-events.service';

@UseGuards(JwtAuthGuard)
@Controller('my-events')
export class MyEventsController {
  constructor(private readonly myEventsService: MyEventsService) {}

  @Get()
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.myEventsService.findMine(user.id);
  }
}
